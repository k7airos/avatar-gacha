# avatar-gacha

手绘风 SVG 头像生成器与趣味头像扭蛋站：**139 个手绘部件 × 9 大槽位 × 主题套装 × 软/硬保底**。

本仓库同时包含两部分：
1. **[`@akairos/avatar-gacha`](packages/avatar/README.md)**（`packages/avatar`）：零依赖、可独立发布的 npm 包——让任何需要用户体系的站点都能**一行替代丑陋的默认头像**，也支持直接集成「换一只 / 锁部件」抽取流程。
2. **头像扭蛋 Web 应用**（根目录 Nuxt 4 应用）：免注册即可试玩的访客抽取站，自带 SQLite 账本、会话历史胶片、互动部件图鉴与可分享藏品页。

---

## 在你的项目中使用 npm 包

```bash
npm install @akairos/avatar-gacha
```

```ts
import { avatarDataUri } from '@akairos/avatar-gacha';

// 同一 userId 永远生成同一只头像，零存储直接放进 <img :src="src" />
const src = avatarDataUri(user.id, {
  shape: 'circle',
  tint: '#3B82F6',
});
```

更多用法（SSR 直出 SVG、纯后端 `./catalog` 子路径抽取、主题套装与锁定机制）见 [packages/avatar/README.md](packages/avatar/README.md)。

---

## Web 应用特性

- **低门槛爽抽体验**：进来即送 50 次抽取，跨自然日回访自动补满至 30 次；55 / 27 / 13 / 5 趣味稀有度分布 + 软/硬保底机制（史诗 ≤ 12 抽、传说 ≤ 25 抽必出）。
- **9 槽锁定 & 套装池**：支持单行点击锁定、一键全部解锁（普通/稀有锁定免费，史诗/传说仅 +1 次）；可选猫猫、五大猫品种及冬日围巾主题套装，保底带出兼容套装部件。
- **双形态与幸运色**：支持方形 / 圆形实时预览、自定义幸运色染色、1024px PNG / 原样 SVG 一键导出。
- **会话历史胶片 & 藏品分享**：保留本次会话最近 10 次抽取方便对比；每次抽取生成只读分享页 `/r/<id>/`，展示九大部件配方并支持 1 天内分享。
- **交互式部件图鉴**：支持按稀有度筛选、方/圆切换、套装随机示例刷新，点击任意部件弹出放大试穿灯箱。
- **增长与共创（可选）**：支持邀请码裂变与 GitHub OAuth 登录持久化；部件署名登记在 `app/avatar/growth.ts`。

---

## 本地开发

需要 Node.js ≥ 20 与 pnpm 10。

```bash
pnpm install
cp .env.example .env
pnpm dev          # 启动本地开发服务：http://localhost:4599
```

常用命令：

```bash
pnpm test                         # 编译子包并运行全部 Vitest 测试（357 个用例）
pnpm build                        # 构建子包与 Nuxt 4 生产产物
pnpm build:pkg                    # 仅编译 packages/avatar
pnpm dev:topup [次数]             # 本地调试：为访客账本充值并重置今日限额
node scripts/regen-snapshot.ts    # 修改部件目录后重新生成 catalog.snapshot.json
node scripts/preview-part.ts <id> # 生成单部件双形态随机组合预览页（preview/）
node scripts/report-set-odds.ts   # 检查套装概率平衡
```

---

## 环境变量

复制 `.env.example` 为 `.env`，所有外部集成均默认关闭且不影响本地试玩：

| 变量 | 说明 |
| --- | --- |
| `NUXT_PUBLIC_SITE_URL` | 站点对外地址，CSRF / Origin / OAuth 回调校验依赖它（默认 `http://localhost:4599`） |
| `NUXT_AVATAR_DATA_DIR` | SQLite 数据库目录，默认项目内 `.data` |
| `NUXT_AVATAR_TRUSTED_PROXIES` | 可信反向代理的精确 IP 或 IPv4 网段，逗号分隔；直连留空 |
| `NUXT_AVATAR_MAX_DB_MB` | SQLite 主库上限（MiB），默认 `512` |
| `NUXT_GITHUB_CLIENT_ID` / `NUXT_GITHUB_CLIENT_SECRET` | 可选：GitHub OAuth App 凭据，配置后显示登录入口 |
| `NUXT_PUBLIC_PULSE_HOST` / `NUXT_PUBLIC_PULSE_WEBSITE_ID` | 可选：统计接入配置，留空时静默禁用 |

---

## 参与贡献

欢迎提交 PR 贡献新的手绘 SVG 部件或主题套装，具体规范与预览自测流程见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## License

[MIT](LICENSE)
