import { isIP } from 'node:net';
import { createError, getHeader, getRequestIP, getRequestWebStream, setResponseHeader, type H3Event } from 'h3';
import { consumeRateLimit } from './rate-limit';

// IPv4 映射地址与普通 IPv4 使用同一个限流键。
function normalizeIp(address: string) {
  return address.startsWith('::ffff:') ? address.slice(7) : address.toLowerCase();
}

// IPv4 转 32 位无符号整数，用于按网段比较。
function ipv4ToInt(address: string) {
  const [a = 0, b = 0, c = 0, d = 0] = address.split('.').map(Number);
  return ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;
}

// 条目可以是精确地址（127.0.0.1 / ::1）或 IPv4 网段（172.18.0.0/16）。
// 容器部署时反向代理的地址会随重建变化，按网段登记才不会失效。
function trustedEntryValid(entry: string) {
  if (entry.includes('/')) {
    const [base = '', bits = ''] = entry.split('/');
    return isIP(base) === 4 && Number.isInteger(Number(bits)) && Number(bits) >= 0 && Number(bits) <= 32;
  }
  return isIP(entry) !== 0;
}

function trustedMatch(address: string, entry: string) {
  const slash = entry.indexOf('/');
  if (slash < 0) return address === entry;
  if (isIP(address) !== 4) return false;
  const base = entry.slice(0, slash);
  const bits = Number(entry.slice(slash + 1));
  const mask = bits === 0 ? 0 : (0xFFFFFFFF << (32 - bits)) >>> 0;
  return ((ipv4ToInt(address) & mask) >>> 0) === ((ipv4ToInt(base) & mask) >>> 0);
}

// 只信任明确登记的代理，从右向左跳过可信跳点，客户端自带的转发头不参与身份判断。
export function requestIp(event: H3Event) {
  const peer = normalizeIp(event.node.req.socket?.remoteAddress || getRequestIP(event) || 'unknown');
  const trusted = String(useRuntimeConfig().avatarTrustedProxies || '')
    .split(',')
    .map(address => normalizeIp(address.trim()))
    .filter(address => address && trustedEntryValid(address));
  const isTrusted = (address: string) => trusted.some(entry => trustedMatch(address, entry));
  if (!isTrusted(peer)) return peer;
  const forwarded = (getHeader(event, 'x-forwarded-for') || '').split(',').map(address => normalizeIp(address.trim()));
  if (!forwarded.every(address => isIP(address))) return peer;
  for (const address of forwarded.reverse()) if (!isTrusted(address)) return address;
  return peer;
}

// 所有入口共用限流错误，避免拒绝响应被代理缓存。
export function assertRequestRateLimit(event: H3Event, key: string, limit: number, windowMs: number) {
  const bucket = consumeRateLimit(key, limit, windowMs);
  if (bucket.allowed) return;
  setResponseHeader(event, 'Cache-Control', 'private, no-store');
  setResponseHeader(event, 'Retry-After', bucket.retryAfter);
  throw createError({ statusCode: 429, statusMessage: 'too_fast' });
}

// 写接口只接收小 JSON；按实际字节计数，分块传输也不能绕过上限。
const MAX_BODY_BYTES = 4096;
export async function readGuestBody(event: H3Event): Promise<Record<string, unknown>> {
  const rejectBody = (statusCode: number, statusMessage: string) => {
    event.node.req.pause();
    setResponseHeader(event, 'Connection', 'close');
    event.node.res.once('finish', () => event.node.req.destroy());
    return createError({ statusCode, statusMessage });
  };
  if (Number(getHeader(event, 'content-length')) > MAX_BODY_BYTES) throw rejectBody(413, 'Payload Too Large');
  const contentType = getHeader(event, 'content-type');
  if (contentType && contentType.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw rejectBody(415, 'Unsupported Media Type');
  const reader = getRequestWebStream(event)?.getReader();
  if (!reader) return {};
  const chunks: Buffer[] = [];
  let bytes = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const raw = await Promise.race([
      (async () => {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) return Buffer.concat(chunks).toString('utf8');
          bytes += chunk.value.byteLength;
          if (bytes > MAX_BODY_BYTES) throw rejectBody(413, 'Payload Too Large');
          chunks.push(Buffer.from(chunk.value));
        }
      })(),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(rejectBody(408, 'Request Timeout')), 5000);
      }),
    ]);
    if (!raw) return {};
    let body: unknown;
    try { body = JSON.parse(raw); }
    catch { throw createError({ statusCode: 400, statusMessage: 'Invalid JSON body' }); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid JSON body' });
    return body as Record<string, unknown>;
  }
  finally {
    clearTimeout(timer);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
