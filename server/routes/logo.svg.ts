import { renderSiteLogo } from '~/logo.ts';

// 站点图标：按部件编号实时渲染，改 logo 只改 app/logo.ts，不会和静态文件漂移。
// 浏览器 favicon 与 apple-touch-icon 都指向这里。
export default defineEventHandler(event => {
  setResponseHeader(event, 'Content-Type', 'image/svg+xml; charset=utf-8');
  setResponseHeader(event, 'Cache-Control', 'public, max-age=604800');
  return renderSiteLogo(512, 'site-favicon');
});
