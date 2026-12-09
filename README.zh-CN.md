<div align="center">
  <img src="docs/assets/logo.svg" alt="avatar-gacha 图标" width="96" height="96" />
  <h1>avatar-gacha</h1>
  <p>
    <strong>零依赖的手绘风 SVG 头像生成引擎与趣味头像扭蛋站。</strong><br />
    <strong>168 个手绘部件 × 9 大槽位 × 7 套主题套装 × 软/硬保底机制。</strong> 一行代码告别丑陋默认头像，或轻松接入可互动换装体验。
  </p>
  <p>
    <a href="README.md">English</a> | <strong>简体中文</strong>
  </p>
  <p>
    <a href="packages/avatar/README.md"><img src="https://img.shields.io/badge/npm-%40akairos%2Favatar--gacha-750EE4?logo=npm&logoColor=white" alt="@akairos/avatar-gacha" /></a>
    <a href="https://github.com/k7airos/avatar-gacha/actions/workflows/ci.yml"><img src="https://github.com/k7airos/avatar-gacha/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="packages/avatar/package.json"><img src="https://img.shields.io/badge/%E8%BF%90%E8%A1%8C%E6%97%B6%E4%BE%9D%E8%B5%96-0-16A34A" alt="零依赖" /></a>
    <a href="packages/avatar/src/catalog.ts"><img src="https://img.shields.io/badge/%E9%83%A8%E4%BB%B6%E5%BA%93-168%20%C3%97%209%20%E6%A7%BD%E4%BD%8D-111827" alt="168 个部件 × 9 大槽位" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT 开源协议" /></a>
  </p>
</div>

---

<p align="center">
  <img src="docs/assets/showcase-hero.svg" alt="avatar-gacha 手绘 SVG 头像精选展示：覆盖多主题套装、稀有度边框、双形态与品牌色染色" width="100%" /><br />
  <sub><strong>168 个手绘部件 · 7 套主题套装 · 纯 SVG 拼接</strong> — 既可一行生成确定性默认头像，也支持内置防穿模约束的趣味扭蛋抽取</sub>
</p>

> **核心能力在 npm 包**：所有生成与渲染能力都封装在 **[`@akairos/avatar-gacha`](packages/avatar/README.md)**（`packages/avatar`）——零运行时依赖、打包仅约 `45 kB`，同时提供开箱即用渲染入口（`.`）与纯后端轻量抽取子路径（`./catalog`）。

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/preview-deterministic.svg" alt="基于 userId 与邮箱种子的确定性默认头像示例" width="100%" /><br />
      <sub><strong>一行替代丑陋默认头像</strong> · 相同 <code>userId</code> / <code>email</code> 永远生成同一只头像，零数据库存储</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/preview-sets.svg" alt="7 套内置主题套装头像展示" width="100%" /><br />
      <sub><strong>7 套内置主题套装</strong> · 猫猫、五大猫品种与冬日围巾套，选定套装保底成套</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/preview-tint-shape.svg" alt="方形与圆形双形态裁切及品牌色自适应演示" width="100%" /><br />
      <sub><strong>方圆双形态 &amp; 品牌染色</strong> · 圆形自动居中缩放并闭合肩线；<code>tint</code> 一键替换强调色系</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/preview-rarities.svg" alt="四档稀有度外框与软硬保底规则图示" width="100%" /><br />
      <sub><strong>4 档稀有度 &amp; 软硬保底</strong> · 55 / 27 / 13 / 5 趣味掉率，5 / 12 / 25 抽硬保底出货</sub>
    </td>
  </tr>
</table>

## 快速接入（`@akairos/avatar-gacha`）

在任何 Node.js、浏览器框架或 Edge Worker 项目中安装即可使用：

```bash
npm install @akairos/avatar-gacha
# 或者 pnpm add @akairos/avatar-gacha / bun add @akairos/avatar-gacha
```

### 用法 1：一行替代用户默认头像（无需改数据库）

传入任意 `user.id`、`email` 或用户名，内置 `FNV-1a + Mulberry32` 确定性算法保证同一用户永远获得同一只头像：

```ts
import { avatarDataUri, avatarSvg } from '@akairos/avatar-gacha';

// 1. 直接放进 <img :src="src" />，零数据库改造
const src = avatarDataUri(user.id, {
  shape: 'circle',
  tint: '#3B82F6', // 可选：将默认品牌紫替换为你的站点主色
});

// 2. 在 SSR / Edge / API 接口中直出 SVG 字符串
const svg = avatarSvg(user.email, {
  shape: 'circle',
  size: 128,
  sets: ['set-cat'], // 可选：宠物/萌系社区直接限定猫猫池
});
```

### 用法 2：接入「换一只 / 锁部件」扭蛋玩法（仅存 ~180B JSON）

数据库只需在用户表保存约 180 字节的 `spec` JSON；部件编号严格**只增不删不改名**，历史头像永久可渲染：

```ts
// 服务端：只引入轻量 ./catalog（不含任何 SVG 绘图字符串）
import { AVATAR_FUN_RARITY_WEIGHTS, rollAvatarSpec } from '@akairos/avatar-gacha/catalog';

const spec = rollAvatarSpec({
  seed: crypto.randomUUID(),
  rarityWeights: AVATAR_FUN_RARITY_WEIGHTS, // { common: 55, rare: 27, epic: 13, legendary: 5 }
  setIds: ['set-cat'],
  setGuarantee: 2, // 选定套装时至少保底命中 2 个兼容本套的部件
  locked: { face: 'face-cat' },
  pity: { dryRare: 3, dryEpic: 8, dryLegendary: 15, rareAt: 5, epicAt: 12, legendaryAt: 25 },
});
```

```ts
// 前端或 SSR：把保存的 spec 渲染为 SVG 或 Data URI
import { avatarToDataUri, renderAvatar } from '@akairos/avatar-gacha';

const svg = renderAvatar(spec, {
  shape: 'circle',
  size: 128,
  frame: true,
  tint: '#3B82F6',
});

const dataUri = avatarToDataUri(svg);
```

### 子路径导出说明

| 引入路径 | 包含内容 | 适用场景 |
| --- | --- | --- |
| `@akairos/avatar-gacha` | 完整渲染器 + 部件目录 | 前端组件、SSR 直出、静态 SVG / Data URI 生成（`generateAvatar`、`avatarSvg`、`avatarDataUri`、`renderAvatar`） |
| `@akairos/avatar-gacha/catalog` | 仅元数据与抽取算法 | 纯后端抽取、锁定校验、持久化与概率验证，零 SVG 字符串负担（`rollAvatarSpec`、`AVATAR_PARTS`、`AVATAR_SETS`） |

完整参数与 TypeScript 类型说明请阅读 [`packages/avatar/README.md`](packages/avatar/README.md)。

## 为什么选择 `avatar-gacha`？

大多数项目还在用单调的几何像素块、双字母圆圈或第三方 HTTP 头像接口。`@akairos/avatar-gacha` 在保持零依赖的同时，为你的用户体系带来真正有个性的默认形象：

| 对比维度 | `@akairos/avatar-gacha` | 几何像素块 / 首字母头像 | 第三方在线头像 API |
| --- | --- | --- | --- |
| **体积与依赖** | 零运行时依赖，纯 TypeScript 拼接 SVG（打包仅 ~45 kB） | 轻量但视觉单一 | 每次渲染都要发外部网络请求 |
| **视觉质感** | **168** 个手绘部件 + 双向兼容白名单（不穿模、不遮挡） | 抽象色块或纯字母 | 样式固定，深度定制困难 |
| **隐私与稳定性** | 100% 本地确定性计算（`FNV-1a + Mulberry32`） | 本地计算 | 暴露用户 ID / 邮箱，受外部限流影响 |
| **品牌与形态适配** | 原生方形 / 圆形构图微调 + 4 阶品牌色 `tint` 派生 | 仅单背景色 | 通常不支持细粒度品牌色联动 |
| **可玩性与扩展** | 原生支持稀有度框、软/硬保底、9 槽锁定与主题套装 | 无 | 仅静态生成 |
| **开源协议** | **MIT** | 各异 | 常带商用或调用额度限制 |

## 部件库与内置套装

当前内置 **168 个手绘部件**，覆盖 **9 大槽位**与 **4 档稀有度**（普通 `common` 75、稀有 `rare` 47、史诗 `epic` 27、传说 `legendary` 19）：

| 槽位 | 编号前缀 | 数量 | 图层职责 |
| --- | --- | :---: | --- |
| `bg` | `bg-` | 17 | 背景底纹（网格、终端、波普半调、霓虹地平线、星空、日出等） |
| `palette` | `pal-` | 22 | 成套配色（肤色、墨线、发色、衣领、腮红与强调色） |
| `face` | `face-` | 13 | 脸型基础（人类、精灵、机甲屏与猫猫脸型） |
| `eyes` | `eyes-` | 22 | 眼神神态、蚊香眼、战术目镜、星芒与猫品种专属眼型 |
| `brows` | `brows-` | 10 | 眉形、创可贴眉、闪电眉与燃魂眉 |
| `mouth` | `mouth-` | 14 | 表情嘴型、小虎牙、泡泡糖与喵喵嘴等 |
| `hair` | `hair-` | 24 | 含前/后双图层的发型（双丸子、公主切、麻花辫、闪电呆毛与猫耳毛发） |
| `accessory` | `acc-` | 25 | 眼镜、赛博护目镜、头顶小鸭、复古相机、红围巾、机械球、铃铛等 |
| `effect` | `fx-` | 21 | 黑胶光环、纸飞机、彩纸喷射、漫画速度线、小乌云、复古弹窗、光环与王冠 |

### 内置主题套装（`sets` / `setIds`）

| 套装编号 | 名称 | 核心 + 扩展部件 | 风格亮点 |
| --- | --- | :---: | --- |
| `set-cat` | 猫猫套 | 10 + 0 | 完整猫脸、兽瞳、喵嘴与全部 5 款猫品种配色集合 |
| `set-cat-tabby` | 狸花猫套 | 3 + 2 | 暖调狸花斑纹、专属耳毛与琥珀眼眸 |
| `set-cat-blue` | 蓝猫套 | 3 + 2 | 英短蓝猫灰蓝配色、短毛质感与圆眼 |
| `set-cat-ragdoll` | 布偶猫套 | 3 + 2 | 柔和奶油海豹双色重点、布偶毛发与蓝眼 |
| `set-cat-siamese` | 暹罗猫套 | 3 + 2 | 经典黑脸重点色暹罗猫搭配细长猫眼 |
| `set-cat-calico` | 三花猫套 | 3 + 2 | 元气三花斑块毛色、耳饰与灵动眼神 |
| `set-winter-scarf` | 冬日围巾套 | 5 + 0 | 奶油暖色调、圆润脸颊、棕色短发与标志性红围巾 |

## Web 趣味扭蛋站（根目录 Nuxt 4 应用）

根目录是一个免注册即可游玩的访客头像扭蛋 Web 应用，基于 Nuxt 4、`@akairos/design` 与单机 SQLite（`better-sqlite3`）：

| 模块 | 核心特性 |
| --- | --- |
| **低门槛爽抽经济** | 进来即送 **50** 次抽取，跨自然日自动补满至 **30** 次；55 / 27 / 13 / 5 趣味掉率 + 软/硬保底（稀有 ≤ 5、史诗 ≤ 12、传说 ≤ 25 抽必出） |
| **9 槽锁定与套装** | 支持整行点击锁定与一键全部解锁（普通/稀有锁定免费，史诗/传说仅 +1 次）；可选主题套装保底带出至少 2 个兼容部件 |
| **双形态 & 幸运色** | 方形 / 圆形实时切换、自定义 `#RRGGBB` 幸运色染色、`1024px` 高清 PNG 与原样 SVG 一键导出 |
| **历史胶片 & 分享** | 保留本次会话最近 10 抽胶片对比；每次抽取生成 1 天只读分享页 `/r/<id>/`，完整展示 9 大部件配方 |
| **互动图鉴 & 增长** | 168 部件图鉴支持按稀有度筛选、套装样例刷新与点击灯箱试穿；可选开启邀请码奖励与 GitHub OAuth 登录持久化 |

### 目录结构

```text
avatar-gacha/
├── packages/avatar/          # @akairos/avatar-gacha 零依赖 npm 包
│   ├── src/                  # catalog.ts, parts.ts, render.ts, roll.ts, rng.ts 及导出入口
│   └── catalog.snapshot.json # 部件只增不删快照（由 Vitest 自动守卫）
├── app/                      # Nuxt 4 前端页面、组件（AvatarRoller / PartGallery / ShareCard）与 composables
├── server/                   # 访客 Cookie、CSRF、限流、SQLite 账本、邀请裂变与 GitHub OAuth
├── docs/assets/              # 由 @akairos/avatar-gacha 确定性生成的 README 矢量展示图
├── scripts/                  # 素材生成、单部件预览、套装概率平衡测试与快照脚本
└── tests/                    # 419 个 Vitest 用例（SVG 渲染、兼容白名单、保底与套装概率测试）
```

## 本地开发

**环境要求：** Node.js `>= 20` 与 `pnpm` `10`。

```bash
pnpm install
cp .env.example .env
pnpm dev          # 启动本地 Nuxt 4 开发服务：http://localhost:4599
```

### 常用命令

```bash
pnpm test                           # 编译子包并运行全部 419 个 Vitest 测试用例
pnpm build                          # 构建 npm 子包与 Nuxt 4 生产产物
pnpm build:pkg                      # 仅编译 packages/avatar
pnpm dev:topup [次数]               # 本地调试：为访客账本充值并重置今日限额
node scripts/regen-snapshot.ts      # 修改部件目录后重新生成 catalog.snapshot.json
node scripts/preview-part.ts <id>   # 生成单部件方/圆随机组合预览页（preview/）
node scripts/report-set-odds.ts     # 统计并校验各主题套装的概率平衡
node scripts/gen-readme-assets.ts   # 重新生成 docs/assets/*.svg 展示图
```

### 环境变量

复制 `.env.example` 为 `.env`，所有外部集成均默认关闭且不影响本地直接运行：

| 变量 | 说明 |
| --- | --- |
| `NUXT_PUBLIC_SITE_URL` | 站点对外地址，用于 CSRF、Origin 与 OAuth 回调校验（默认 `http://localhost:4599`） |
| `NUXT_AVATAR_DATA_DIR` | SQLite 数据库目录，默认 `.data` |
| `NUXT_AVATAR_TRUSTED_PROXIES` | 可信反向代理的精确 IP 或 IPv4 网段（逗号分隔），直连部署留空 |
| `NUXT_AVATAR_MAX_DB_MB` | SQLite 主库体积上限（MiB），默认 `512` |
| `NUXT_GITHUB_CLIENT_ID` / `NUXT_GITHUB_CLIENT_SECRET` | 可选：GitHub OAuth App 凭据，配置后开启登录持久化入口 |
| `NUXT_PUBLIC_PULSE_HOST` / `NUXT_PUBLIC_PULSE_WEBSITE_ID` | 可选：站点统计配置，留空时静默禁用 |

## 参与贡献

欢迎提交 PR 贡献新的手绘 SVG 部件、主题套装或优化交互体验！

- 统一画布 `viewBox="0 0 128 128"`，扁平填色 + `3px` 墨线描边，核心特征落在以 `(64, 60)` 为中心、半径 `R ≤ 52` 的圆形安全区内。
- **已有部件编号只增不删不改名**；若存在遮挡冲突需显式配置 `allow` 白名单。
- 提交前请运行 `pnpm build:pkg && node scripts/regen-snapshot.ts && pnpm test` 确保全组合校验通过。

详细规范、单部件自测方法与署名登记请见 [`CONTRIBUTING.md`](CONTRIBUTING.md)。

<p align="center">
  <a href="packages/avatar/README.md"><img src="https://img.shields.io/badge/npm-%40akairos%2Favatar--gacha-750EE4" alt="@akairos/avatar-gacha" /></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-Welcome-16A34A" alt="欢迎提交 PR" /></a>
  <a href="https://github.com/k7airos/avatar-gacha/issues"><img src="https://img.shields.io/badge/Issues-GitHub-111827" alt="GitHub Issues" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT 开源协议" /></a>
</p>

---

## 开源协议

本项目基于 **MIT License** 开源，详见 [`LICENSE`](LICENSE)。
