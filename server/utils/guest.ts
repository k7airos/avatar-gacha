import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createError, deleteCookie, getCookie, getHeader, setCookie, setResponseHeader, type H3Event } from 'h3';
import { GACHA_DAILY_CAP, GACHA_DAILY_REFILL, GACHA_INITIAL_ROLLS } from '~/avatar/gacha-config.ts';
import { useSqlite, type GuestRow } from './db';
import { assertRequestRateLimit, requestIp } from './request';

export const GUEST_COOKIE = 'av_guest';
export const CSRF_COOKIE = 'av_csrf';
export const FLASH_COOKIE = 'av_flash';

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const secureCookie = () => process.env.NODE_ENV === 'production';

// 访客身份：首次访问发一个随机 UUID 的 HttpOnly Cookie，只作身份标识，不含敏感信息。
export function ensureGuest(event: H3Event): string {
  let id = getCookie(event, GUEST_COOKIE);
  if (!id || !UUID_PATTERN.test(id)) id = randomUUID();
  setCookie(event, GUEST_COOKIE, id, { path: '/', httpOnly: true, sameSite: 'lax', secure: secureCookie(), maxAge: 180 * 24 * 60 * 60 });
  return id;
}

// 取访客行，不存在则按初始次数建行；跨自然日访问时自动补足低余额至每日保底额度。
export function ensureGuestRow(id: string, ipHash: string, event: H3Event): GuestRow {
  const sqlite = useSqlite();
  const today = gachaDay();
  const existing = sqlite.prepare('SELECT * FROM guests WHERE id = ?').get(id) as GuestRow | undefined;
  if (existing) {
    if (existing.refill_day !== today) {
      sqlite.prepare('UPDATE guests SET balance = MAX(balance, ?), refill_day = ? WHERE id = ?').run(GACHA_DAILY_REFILL, today, id);
      return sqlite.prepare('SELECT * FROM guests WHERE id = ?').get(id) as GuestRow;
    }
    return existing;
  }
  // 允许换浏览器领取初始次数，只限制短时间批量建档产生的写库压力。
  assertRequestRateLimit(event, 'guest-create:total', 120, 60_000);
  assertRequestRateLimit(event, `guest-create:ip:${ipHash}`, 30, 15 * 60_000);
  sqlite.prepare('INSERT OR IGNORE INTO guests (id, balance, day, rolls_today, ip_hash, created_at, refill_day) VALUES (?, ?, ?, 0, ?, ?, ?)').run(id, GACHA_INITIAL_ROLLS, '', ipHash, Date.now(), today);
  return sqlite.prepare('SELECT * FROM guests WHERE id = ?').get(id) as GuestRow;
}

export function guestIpHash(event: H3Event) {
  return createHash('sha256').update(requestIp(event)).digest('hex');
}

// 每日补底与抽取上限按东八区自然日划分。
export function gachaDay(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(date);
}

// 双重提交 Cookie 防 CSRF：令牌不写服务端，Cookie 与请求头一致即通过。
export function ensureCsrfToken(event: H3Event) {
  setResponseHeader(event, 'Cache-Control', 'private, no-store');
  setResponseHeader(event, 'Vary', 'Cookie');
  const existing = getCookie(event, CSRF_COOKIE);
  if (existing) return existing;
  const token = randomBytes(24).toString('base64url');
  setCookie(event, CSRF_COOKIE, token, { path: '/', httpOnly: false, sameSite: 'lax', secure: secureCookie(), maxAge: 60 * 60 * 24 * 30 });
  return token;
}

function tokenMatches(expected: string, supplied: string) {
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

// 写请求统一校验：Origin 同源 + CSRF 双提交 + 每 IP 窗口限流。
export function assertMutationRequest(event: H3Event, rateKey: string, ipLimit = 60) {
  const { siteUrl } = useRuntimeConfig().public;
  const origin = getHeader(event, 'origin');
  if (origin) {
    let allowed = false;
    try { allowed = new URL(origin).origin === new URL(String(siteUrl)).origin; }
    catch { allowed = false; }
    if (!allowed) throw createError({ statusCode: 403, statusMessage: '请求来源无效。' });
  }
  const csrfCookie = getCookie(event, CSRF_COOKIE);
  const csrfHeader = getHeader(event, 'x-csrf-token') || '';
  if (!tokenMatches(csrfCookie || '', csrfHeader)) throw createError({ statusCode: 403, statusMessage: 'CSRF 校验失败。' });
  assertRequestRateLimit(event, `ip:${requestIp(event)}:${rateKey}`, ipLimit, 15 * 60 * 1000);
}

// 今日剩余抽取（防脚本刷库，不扣次数）。
export function remainingToday(row: GuestRow, day = gachaDay()) {
  return Math.max(0, GACHA_DAILY_CAP - (row.day === day ? row.rolls_today : 0));
}

// 邀请码：8 位小写字母数字，去掉易混的 0/o/1/i/l。
const INVITE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const INVITE_CODE_PATTERN = /^[a-hjkmnp-z2-9]{8}$/;

export function newInviteCode() {
  let code = '';
  for (const byte of randomBytes(8)) code += INVITE_ALPHABET[byte % INVITE_ALPHABET.length]!;
  return code;
}

/** 每个访客一个邀请码：首次用到时懒生成，撞码靠唯一索引重试。
 *  返回 null 表示本次没生成成功（并发或迁移中的旧行冲突），调用方降级为无邀请码，不炸整个请求。 */
export function ensureInviteCode(id: string, row: GuestRow): string | null {
  if (row.invite_code) return row.invite_code;
  const sqlite = useSqlite();
  const update = sqlite.prepare('UPDATE guests SET invite_code = ? WHERE id = ? AND invite_code IS NULL');
  const select = sqlite.prepare('SELECT invite_code FROM guests WHERE id = ?');
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      update.run(newInviteCode(), id);
      const updated = select.get(id) as { invite_code: string | null };
      if (updated.invite_code) return updated.invite_code;
    }
    catch (error) {
      if (!(error instanceof Error && error.message.includes('UNIQUE'))) throw error;
    }
  }
  // 连续撞码或并发被占,这次返回 null,下次 state 再试;不影响主功能。
  return null;
}

/** 一次性提示：跨请求给前端带一句话（如 OAuth 回跳的登录结果），读后即焚。 */
export function setFlash(event: H3Event, value: Record<string, unknown>) {
  setCookie(event, FLASH_COOKIE, JSON.stringify(value), { path: '/', httpOnly: true, sameSite: 'lax', secure: secureCookie(), maxAge: 120 });
}

export function takeFlash(event: H3Event): Record<string, unknown> | null {
  const raw = getCookie(event, FLASH_COOKIE);
  if (raw) deleteCookie(event, FLASH_COOKIE, { path: '/' });
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' ? value as Record<string, unknown> : null;
  }
  catch { return null; }
}
