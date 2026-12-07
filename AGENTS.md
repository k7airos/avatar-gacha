# 项目约定

## 定位

`avatar-gacha` 采用 pnpm workspace 结构，包含两层：
- `packages/avatar`（`@akairos/avatar-gacha`）：零依赖的手绘 SVG 头像引擎（支持确定性默认头像、`./catalog` 纯后端子路径、主题套装、软/硬保底与双形态渲染）。
- 根目录 Nuxt 4 应用：免注册的趣味访客头像抽取站，访客身份绑定浏览器 Cookie，自带 SQLite 账本，直接引用 `@akairos/avatar-gacha`。

## 设计

- 视觉体系基于 `@akairos/design`（详见 `node_modules/@akairos/design/README.md`），采用 comfortable 密度与品牌紫规范：品牌紫、墨色、荧光笔、宋体标题、直角线框与按钮，主按钮与展示卡用错位投影。
- 本站适配层变量写在 `app/assets/css/main.css`，不修改包内令牌。

## 部件库

- **创作或修改部件（含组合约束、稀有度调整）必须走 `avatar-parts` skill**：源文件位于 `.agents/skills/avatar-parts/SKILL.md`。
- 部件源码位于 `packages/avatar/src/`（`catalog.ts` / `parts.ts` / `render.ts` / `roll.ts` / `rng.ts`）：编号只增不删不改名；修改后运行 `pnpm build:pkg && node scripts/regen-snapshot.ts`，再跑 `pnpm test` 校验一致性。
- 新增部件会被 `tests/avatar-parts.test.ts` 自动覆盖（固定部件 + 随机组合），无需改测试文件；人眼检查用 `node scripts/preview-part.ts <部件编号>`。

## 服务端

- 后端是单机 SQLite（`server/utils/db.ts`），访客身份、CSRF、限流、邀请码与闪存 Cookie 在 `server/utils/guest.ts`；趣味模式配置集中于 `app/avatar/gacha-config.ts`。
- 裂变与共创：邀请认领在 `server/api/avatar/invite.post.ts`，结算挂在 roll 接口（被邀请人首次抽取成功才发奖励）；GitHub OAuth 在 `server/api/auth/github/`；常量与部件署名在 `app/avatar/growth.ts`。
- Pulse 统计为可选项：同时配置 `NUXT_PUBLIC_PULSE_HOST` 与 `NUXT_PUBLIC_PULSE_WEBSITE_ID` 时启用。

## 通用

- 业务逻辑优先复用 composable；关键变量和函数使用简短中文注释。
- 仅校验变更文件和必要逻辑，不默认启动开发服务或自动浏览器验证；提交、部署与发版按用户明确指令执行。
