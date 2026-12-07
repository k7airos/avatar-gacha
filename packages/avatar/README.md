# `@akairos/avatar-gacha`

零依赖的手绘风格 SVG 头像生成器，让任何带有用户体系的站点都能**一行替代丑陋的默认头像**，也支持做成可交互的扭蛋换装体验。

- **零依赖 & 轻量**：全纯 TypeScript / SVG 字符串拼接，无 Canvas / 字体 / DOM 运行时依赖，浏览器、Node.js、Cloudflare Workers / Edge 通用。
- **一行生成默认头像（零存储）**：内置 FNV-1a + Mulberry32 确定性 PRNG，传入任意 `userId` / `email` / `username`，永远产出同一只风格统一、细节丰富的头像。
- **137+ 个手绘部件 × 9 大槽位**（当前 **139** 个）：背景、配色、脸型、眼睛、眉毛、嘴巴、发型、配饰、特效，内置遮挡兼容约束，杜绝穿模。
- **双形态 & 品牌染色**：原生支持方形 / 圆形裁切（圆形模式自动微缩居中并闭合肩线），通过 `tint` 一键把主强调色换成宿主站品牌色。
- **纯后端抽取子路径（`./catalog`）**：不含任何 SVG 字符串，适合服务端抽取、校验与持久化（仅需保存 ~180 字节的 `spec` JSON）。

---

## 安装

```bash
npm install @akairos/avatar-gacha
# or pnpm add @akairos/avatar-gacha / bun add @akairos/avatar-gacha
```

---

## 用法 1：一行替代用户默认头像（无需改数据库）

```ts
import { avatarDataUri, avatarSvg } from '@akairos/avatar-gacha';

// 1. 直接放进 <img :src="src" />，相同 userId 永远得到同一只头像
const src = avatarDataUri(user.id, {
  shape: 'circle',
  tint: '#3B82F6', // 可选：把默认强调色换成你站点的品牌色
});

// 2. 在 SSR / API 接口中直出 SVG 字符串
const svg = avatarSvg(user.email, {
  shape: 'circle',
  size: 128,
  sets: ['set-cat'], // 可选：宠物/社区场景限定为猫系主题
});
```

---

## 用法 2：接入「换一只 / 锁部件」头像扭蛋（仅存 ~180B JSON）

把抽取到的 `spec` JSON 存在用户表的 `avatar_spec` 字段即可；部件编号只增不删，历史头像永久可渲染。

```ts
// 服务端：只引入轻量 ./catalog（不含 SVG 字符串）
import {
  AVATAR_FUN_RARITY_WEIGHTS,
  rollAvatarSpec,
} from '@akairos/avatar-gacha/catalog';

const spec = rollAvatarSpec({
  seed: crypto.randomUUID(),
  rarityWeights: AVATAR_FUN_RARITY_WEIGHTS, // 55 / 27 / 13 / 5
  setIds: ['set-cat'],
  setGuarantee: 2, // 选套装时至少保底命中 2 个兼容本套部件
  locked: { face: 'face-cat' }, // 可选：锁定用户喜欢的部件
  pity: { dryRare: 3, dryEpic: 8, dryLegendary: 15, rareAt: 5, epicAt: 12, legendaryAt: 25 },
});
```

```ts
// 前端或 SSR：把保存的 spec 渲染为 SVG / Data URI
import { avatarToDataUri, renderAvatar } from '@akairos/avatar-gacha';

const svg = renderAvatar(spec, {
  shape: 'circle',
  size: 128,
  frame: false, // 默认头像可关闭稀有度边框更清爽
  tint: '#3B82F6',
});

const dataUri = avatarToDataUri(svg);
```

---

## 配置项一览

### `generateAvatar(seed, options)` / `avatarSvg` / `avatarDataUri`

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `shape` | `'square' \| 'circle'` | `'square'` | 方形或圆形裁切输出 |
| `size` | `number` | `undefined` | 输出 SVG `width` / `height`（不传随容器自适应） |
| `tint` | `string` | `'#750EE4'` | `#RRGGBB` 十六进制颜色，派生浅/中/深色替换默认强调色 |
| `frame` | `boolean` | `false` (`generateAvatar`) / `true` (`renderAvatar`) | 是否绘制稀有度外框 |
| `sets` | `string[]` | `undefined` | 限定主题套装池（见下表） |
| `member` | `boolean` | `true` | 是否允许会员专属部件出现 |
| `rarityWeights` | `Record<AvatarRarity, number>` | `AVATAR_FUN_RARITY_WEIGHTS` | 自定义四档稀有度权重 |
| `setGuarantee` | `number` | `sets?.length ? 2 : 0` | 选套装时保底命中的本套兼容部件数 |
| `title` | `string` | `undefined` | 无障碍 `<title>` 标签 |
| `clipId` | `string` | `'avatar-circle'` | 圆形 `<clipPath>` DOM id（同页多头像建议按 id 区分） |

### 内置主题套装（`sets`）

- `set-cat`：猫猫套（全品种猫元素集合）
- `set-cat-tabby`：狸花猫套
- `set-cat-blue`：蓝猫套
- `set-cat-ragdoll`：布偶猫套
- `set-cat-siamese`：暹罗猫套
- `set-cat-calico`：三花猫套
- `set-winter-scarf`：冬日围巾套

## License

MIT
