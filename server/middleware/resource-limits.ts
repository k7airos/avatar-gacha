import { assertRequestRateLimit, requestIp } from '../utils/request';

// 静态构建资源交给静态服务器；其余动态请求在读库、SSR 和上游查询之前限速。
export default defineEventHandler(event => {
  if (event.path.startsWith('/_nuxt/')) return;
  assertRequestRateLimit(event, 'dynamic:burst', 50, 1000);
  assertRequestRateLimit(event, 'dynamic:total', 1200, 60_000);
  assertRequestRateLimit(event, `dynamic:ip:${requestIp(event)}`, 120, 60_000);
});
