import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { createApp, createEvent, createRouter, defineEventHandler, toWebHandler } from 'h3';
import type Database from 'better-sqlite3';
import { readGuestBody, requestIp } from '../server/utils/request';
import { AVATAR_INVITE_BONUS } from '../app/avatar/growth';
import { GACHA_DAILY_REFILL, GACHA_INITIAL_ROLLS } from '../app/avatar/gacha-config';

// 所有接口使用独立临时账本，不触碰本地访客数据。
const dataDir = mkdtempSync(join(tmpdir(), 'avatar-security-'));
const config = { avatarDataDir: dataDir, avatarTrustedProxies: '', avatarMaxDbMb: 1, pulseHost: 'https://pulse.test', pulseReadKey: 'test-read-key', pulseWebsiteId: 'ws_test', public: { siteUrl: 'https://avatar.test' } };
let sqlite: Database.Database;
vi.stubGlobal('useRuntimeConfig', () => config);
vi.stubGlobal('defineEventHandler', defineEventHandler);

afterAll(() => {
  sqlite?.close();
  rmSync(dataDir, { recursive: true, force: true });
  vi.unstubAllGlobals();
});

beforeEach(() => {
  config.avatarTrustedProxies = '';
});

// 模拟真实连接 IP；转发头仍走实际的可信代理判断。
function clientEvent(peer: string, forwarded = '') {
  const socket = new Socket();
  Object.defineProperty(socket, 'remoteAddress', { value: peer });
  const request = new IncomingMessage(socket);
  request.headers = { 'x-forwarded-for': forwarded };
  return createEvent(request, new ServerResponse(request));
}

describe('request protection', () => {
  it('直连忽略转发头，可信代理取最靠右的非可信来源', () => {
    expect(requestIp(clientEvent('192.0.2.1', '198.51.100.1'))).toBe('192.0.2.1');
    config.avatarTrustedProxies = '127.0.0.1,::1';
    expect(requestIp(clientEvent('::ffff:127.0.0.1', '198.51.100.1, 192.0.2.1'))).toBe('192.0.2.1');
    expect(requestIp(clientEvent('127.0.0.1', '198.51.100.1, 192.0.2.1, ::1'))).toBe('192.0.2.1');
    expect(requestIp(clientEvent('127.0.0.1', 'invalid-ip'))).toBe('127.0.0.1');
  });

  it('可信代理支持 IPv4 网段（容器内代理地址会随重建变化）', () => {
    config.avatarTrustedProxies = '172.18.0.0/16';
    // 网段内的代理：取转发链里第一个非可信地址
    expect(requestIp(clientEvent('172.18.0.5', '198.51.100.7, 172.18.0.9'))).toBe('198.51.100.7');
    // 网段外的直连：不信任转发头
    expect(requestIp(clientEvent('192.0.2.9', '198.51.100.7'))).toBe('192.0.2.9');
    // 边界：/16 的最后一跳仍在网段内
    expect(requestIp(clientEvent('172.18.255.254', '203.0.113.4'))).toBe('203.0.113.4');
    // /32 等价于单地址；非法网段被忽略
    config.avatarTrustedProxies = '172.18.0.5/32';
    expect(requestIp(clientEvent('172.18.0.5', '203.0.113.5'))).toBe('203.0.113.5');
    expect(requestIp(clientEvent('172.18.0.6', '203.0.113.5'))).toBe('172.18.0.6');
    config.avatarTrustedProxies = '172.18.0.0/33,not-an-ip';
    expect(requestIp(clientEvent('172.18.0.5', '203.0.113.6'))).toBe('172.18.0.5');
  });

  it('动态请求在业务处理前限速，伪造转发头不能增加额度', async () => {
    vi.resetModules();
    const guard = (await import('../server/middleware/resource-limits')).default;
    const app = createApp();
    app.use(defineEventHandler(event => { Object.defineProperty(event.node.req.socket, 'remoteAddress', { value: '192.0.2.10' }); }));
    app.use(guard);
    app.use(defineEventHandler(() => ({ ok: true })));
    const dispatch = toWebHandler(app);
    for (let index = 0; index < 50; index++) {
      expect((await dispatch(new Request('https://avatar.test/api/probe', { headers: { 'x-forwarded-for': `198.51.100.${index}` } }))).status).toBe(200);
    }
    const response = await dispatch(new Request('https://avatar.test/api/probe'));
    expect(response.status).toBe(429);
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0);
    expect((await dispatch(new Request('https://avatar.test/_nuxt/app.js'))).status).toBe(200);
  });

  it('按实际 UTF-8 字节限制正文，拦截已知长度和分块超限，并拒绝坏 JSON', async () => {
    const app = createApp();
    app.use(defineEventHandler(event => readGuestBody(event)));
    const dispatch = toWebHandler(app);
    const request = (body: string, headers: Record<string, string> = {}) => dispatch(new Request('https://avatar.test/api/probe', {
      method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body,
    }));
    expect(await (await request('{"color":"#FF0000"}')).json()).toEqual({ color: '#FF0000' });
    expect((await request('x'.repeat(4097), { 'content-length': '4097' })).status).toBe(413);
    expect((await request(JSON.stringify({ color: '紫'.repeat(1400) }))).status).toBe(413);
    expect((await request('{')).status).toBe(400);
    expect((await request('[]')).status).toBe(400);
    expect((await request('{}', { 'content-type': 'text/plain' })).status).toBe(415);
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(2048));
        controller.enqueue(new Uint8Array(2049));
        controller.close();
      },
    });
    const response = await dispatch(new Request('https://avatar.test/api/probe', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: stream, duplex: 'half',
    } as RequestInit));
    expect(response.status).toBe(413);
  });

  it('慢请求五秒后结束，不继续等待请求体', async () => {
    vi.useFakeTimers();
    try {
      const app = createApp();
      app.use(defineEventHandler(event => readGuestBody(event)));
      const pending = toWebHandler(app)(new Request('https://avatar.test/api/probe', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: new ReadableStream(), duplex: 'half',
      } as RequestInit));
      await vi.advanceTimersByTimeAsync(5001);
      expect((await pending).status).toBe(408);
    }
    finally { vi.useRealTimers(); }
  });

  it('Node 分块请求超限后暂停读取并在响应结束时关闭连接', async () => {
    const request = new IncomingMessage(new Socket());
    request.method = 'POST';
    request.headers = { 'content-type': 'application/json', 'transfer-encoding': 'chunked' };
    const response = new ServerResponse(request);
    const pending = readGuestBody(createEvent(request, response));
    const rejected = expect(pending).rejects.toMatchObject({ statusCode: 413 });
    request.push(Buffer.alloc(2048));
    request.push(Buffer.alloc(2049));
    await rejected;
    expect(request.isPaused()).toBe(true);
    expect(response.getHeader('connection')).toBe('close');
    response.emit('finish');
    expect(request.destroyed).toBe(true);
  });
});

describe('bounded rate limiter', () => {
  it('满载拒绝新键而保留有效限额，过期后回收容量', async () => {
    vi.resetModules();
    const { consumeRateLimit } = await import('../server/utils/rate-limit');
    for (let index = 0; index < 10_000; index++) expect(consumeRateLimit(`ip:${index}`, 1, 60_000, 100_000).allowed).toBe(true);
    expect(consumeRateLimit('overflow', 1, 60_000, 100_001).allowed).toBe(false);
    expect(consumeRateLimit('ip:0', 1, 60_000, 100_001).allowed).toBe(false);
    expect(consumeRateLimit('overflow', 1, 60_000, 160_001).allowed).toBe(true);
  });
});

describe('guest storage protection', () => {
  it('同 IP 可换浏览器领取和邀请，批量建档到限不影响已有访客', async () => {
    vi.resetModules();
    sqlite = (await import('../server/utils/db')).useSqlite();
    const router = createRouter();
    router.get('/api/avatar/state', (await import('../server/api/avatar/state.get')).default);
    router.post('/api/avatar/invite', (await import('../server/api/avatar/invite.post')).default);
    router.post('/api/avatar/roll', (await import('../server/api/avatar/roll.post')).default);
    router.post('/api/avatar/lucky', (await import('../server/api/avatar/lucky.post')).default);
    const app = createApp();
    app.use(defineEventHandler(event => { Object.defineProperty(event.node.req.socket, 'remoteAddress', { value: '192.0.2.20' }); }));
    app.use(router);
    const dispatch = toWebHandler(app);
    const request = (path: string, id: string, body?: object) => dispatch(new Request(`https://avatar.test${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { cookie: `av_guest=${id}; av_csrf=test-token`, 'x-csrf-token': 'test-token', 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }));
    const inviterId = randomUUID();
    const inviteeId = randomUUID();
    const inviter = await (await request('/api/avatar/state', inviterId)).json();
    expect(inviter.balance).toBe(GACHA_INITIAL_ROLLS);
    expect(inviter.pity).toEqual({ rare: 0, epic: 0, legendary: 0 });
    expect((await (await request('/api/avatar/state', inviteeId)).json()).balance).toBe(GACHA_INITIAL_ROLLS);
    expect((await (await request('/api/avatar/invite', inviteeId, { code: inviter.inviteCode })).json()).balance).toBe(GACHA_INITIAL_ROLLS + AVATAR_INVITE_BONUS);
    const inviteeRoll = await request('/api/avatar/roll', inviteeId, {});
    expect(inviteeRoll.status).toBe(200);
    expect((await inviteeRoll.json()).pity).toEqual({
      rare: expect.any(Number),
      epic: expect.any(Number),
      legendary: expect.any(Number),
    });
    expect((await (await request('/api/avatar/state', inviterId)).json()).balance).toBe(GACHA_INITIAL_ROLLS + AVATAR_INVITE_BONUS);
    for (let index = 0; index < 28; index++) expect((await request('/api/avatar/state', randomUUID())).status).toBe(200);
    expect((await request('/api/avatar/state', randomUUID())).status).toBe(429);
    expect((await request('/api/avatar/state', inviterId)).status).toBe(200);
    expect((await request('/api/avatar/roll', inviterId, {})).status).toBe(200);
    expect((await request('/api/avatar/lucky', inviterId, { color: '#FF0000' })).status).toBe(200);
    const before = sqlite.prepare('SELECT balance FROM guests WHERE id = ?').get(inviterId);
    expect((await request('/api/avatar/roll', inviterId, { padding: 'x'.repeat(4096) })).status).toBe(413);
    expect(sqlite.prepare('SELECT balance FROM guests WHERE id = ?').get(inviterId)).toEqual(before);

    // 跨日回访：余额低于每日保底时自动补满至 GACHA_DAILY_REFILL，高于保底则不缩水。
    sqlite.prepare("UPDATE guests SET balance = 3, refill_day = '2000-01-01' WHERE id = ?").run(inviteeId);
    expect((await (await request('/api/avatar/state', inviteeId)).json()).balance).toBe(GACHA_DAILY_REFILL);
    sqlite.prepare("UPDATE guests SET refill_day = '2000-01-01' WHERE id = ?").run(inviterId);
    const inviterBalance = (sqlite.prepare('SELECT balance FROM guests WHERE id = ?').get(inviterId) as { balance: number }).balance;
    expect(inviterBalance).toBeGreaterThan(GACHA_DAILY_REFILL);
    expect((await (await request('/api/avatar/state', inviterId)).json()).balance).toBe(inviterBalance);
  });

  it('数据库到容量上限后拒绝增长并保留原有记录', () => {
    const pageSize = sqlite.pragma('page_size', { simple: true }) as number;
    expect((sqlite.pragma('max_page_count', { simple: true }) as number) * pageSize).toBe(1024 * 1024);
    expect(sqlite.pragma('journal_size_limit', { simple: true })).toBe(16 * 1024 * 1024);
    const before = sqlite.prepare('SELECT COUNT(*) AS count FROM guests').get();
    expect(() => sqlite.transaction(() => {
      sqlite.exec('CREATE TABLE audit_capacity (data BLOB)');
      sqlite.prepare('INSERT INTO audit_capacity (data) VALUES (zeroblob(?))').run(2 * 1024 * 1024);
    })()).toThrow();
    expect(sqlite.prepare('SELECT COUNT(*) AS count FROM guests').get()).toEqual(before);
    expect(sqlite.prepare("SELECT name FROM sqlite_master WHERE name = 'audit_capacity'").get()).toBeUndefined();
  });
});

describe('upstream protection', () => {
  it('统计并发请求只查一次上游，失败后暂停一分钟再试', async () => {
    // read key 现在只从运行时环境读取，不再走 runtimeConfig。
    process.env.PULSE_READ_API_KEY = 'test-read-key';
    vi.resetModules();
    const upstream = vi.fn()
      .mockResolvedValueOnce({ websites: [{ id: 'site-test', publicId: 'ws_test' }] })
      .mockRejectedValue(new Error('upstream unavailable'));
    vi.stubGlobal('$fetch', upstream);
    const app = createApp();
    app.use((await import('../server/api/avatar/wants.get')).default);
    const dispatch = toWebHandler(app);
    const responses = await Promise.all(Array.from({ length: 20 }, () => dispatch(new Request('https://avatar.test/api/avatar/wants'))));
    expect(responses.every(response => response.status === 200)).toBe(true);
    expect(upstream).toHaveBeenCalledTimes(2);
    await dispatch(new Request('https://avatar.test/api/avatar/wants'));
    expect(upstream).toHaveBeenCalledTimes(2);
    expect(upstream.mock.calls.every(([, options]) => options.timeout === 4000 && options.retry === 0)).toBe(true);
    delete process.env.PULSE_READ_API_KEY;
  });
});
