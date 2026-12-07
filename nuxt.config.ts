export default defineNuxtConfig({
  compatibilityDate: '2026-08-27',
  devtools: { enabled: false },
  modules: ['@akairos/nuxt-pulse', '@nuxtjs/i18n', '@nuxtjs/color-mode'],
  // Pulse 统计：两个值都配置后才启用；本地不填 websiteId 时静默关闭，不影响功能。
  pulse: {
    host: process.env.NUXT_PUBLIC_PULSE_HOST || '',
    websiteId: process.env.NUXT_PUBLIC_PULSE_WEBSITE_ID || '',
    autoTrack: true,
    enabled: Boolean(process.env.NUXT_PUBLIC_PULSE_HOST && process.env.NUXT_PUBLIC_PULSE_WEBSITE_ID),
  },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    // 访客账本（SQLite）存放目录，默认项目内 .data。
    avatarDataDir: process.env.NUXT_AVATAR_DATA_DIR || '',
    // 仅接受这些代理地址提供的转发链；留空时直接按连接来源限流。
    avatarTrustedProxies: process.env.NUXT_AVATAR_TRUSTED_PROXIES || '',
    // SQLite 主库容量上限（MiB），到限后拒绝继续增长，保留现有数据。
    avatarMaxDbMb: process.env.NUXT_AVATAR_MAX_DB_MB || 512,
    // GitHub OAuth App（https://github.com/settings/developers 创建，回调填 <siteUrl>/api/auth/github/callback）。
    githubClientId: process.env.NUXT_GITHUB_CLIENT_ID || '',
    githubClientSecret: process.env.NUXT_GITHUB_CLIENT_SECRET || '',
    // Pulse 服务端读数以统计「想要更多」按钮的票：host + websiteId 在这里，
    // read key 由 wants.get.ts 直接读 process.env.PULSE_READ_API_KEY（不进构建产物）。
    pulseHost: process.env.NUXT_PUBLIC_PULSE_HOST || '',
    pulseWebsiteId: process.env.NUXT_PUBLIC_PULSE_WEBSITE_ID || '',
    public: {
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:4599',
      // 配了 OAuth 才向访客显示登录入口。
      githubEnabled: Boolean(process.env.NUXT_GITHUB_CLIENT_ID),
    },
  },
  i18n: {
    strategy: 'prefix_except_default',
    defaultLocale: 'zh',
    locales: [
      { code: 'zh', language: 'zh-CN', name: '简体中文', file: 'zh.json' },
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json' },
    ],
    langDir: 'locales',
    detectBrowserLanguage: false,
    trailingSlash: true,
  },
  colorMode: {
    preference: 'system',
    fallback: 'light',
    classSuffix: '',
    storageKey: 'avatar-gacha-color-mode',
  },
  nitro: {
    compressPublicAssets: true,
    // logo.svg 是服务端路由，静态生成时也预渲染一份。
    prerender: { routes: ['/logo.svg'] },
  },
  app: {
    head: {
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      ],
      // favicon 链接在 app.vue 里按 logo 部件指纹输出（换 logo 自动换版本号）。
    },
  },
});
