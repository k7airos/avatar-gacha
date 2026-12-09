<div align="center">
  <img src="https://raw.githubusercontent.com/k7airos/avatar-gacha/main/docs/assets/logo.svg" alt="@akairos/avatar-gacha Logo" width="88" height="88" />
  <h1>@akairos/avatar-gacha</h1>
  <p>
    <strong>Zero-dependency hand-drawn SVG avatar generator &amp; gacha roll engine.</strong><br />
    Drop-in replacement for boring default user avatars — deterministic from any <code>userId</code>, or interactive with 9-slot locking, 7 theme sets &amp; pity protection.
  </p>
  <p>
    <a href="https://github.com/k7airos/avatar-gacha#readme">GitHub (EN)</a> | <a href="https://github.com/k7airos/avatar-gacha/blob/main/README.zh-CN.md">简体中文</a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Dependencies-0-16A34A" alt="Zero Dependencies" />
    <img src="https://img.shields.io/badge/Parts-168%20%C3%97%209%20Slots-111827" alt="168 Parts across 9 Slots" />
    <img src="https://img.shields.io/badge/Types-TypeScript-3178C6" alt="TypeScript Included" />
    <img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT License" />
  </p>
</div>

---

<p align="center">
  <img src="https://raw.githubusercontent.com/k7airos/avatar-gacha/main/docs/assets/showcase-hero.svg" alt="@akairos/avatar-gacha avatar showcase" width="100%" />
</p>

## Highlights

- **Zero Runtime Dependencies (~45 kB packed)**: Pure TypeScript string-composed SVG. Works identically in browsers, Node.js, Bun, Deno, and Cloudflare Workers / Edge runtimes with no Canvas or DOM required.
- **One-Line Deterministic Avatars**: Built-in `FNV-1a + Mulberry32` PRNG maps any `userId`, `email`, or username to the exact same illustrated avatar with zero database storage.
- **168 Hand-Drawn Parts × 9 Slots**: `bg` (17), `palette` (22), `face` (13), `eyes` (22), `brows` (10), `mouth` (14), `hair` (24), `accessory` (25), and `effect` (21) with bidirectional occlusion compatibility guards.
- **Dual Shape & Dynamic Brand Tint**: Supports both `square` and `circle` output (circular crop scales composition and closes shoulder strokes) plus 4-shade dynamic `tint` derivation from any `#RRGGBB` hex color.
- **Lightweight Server Subpath (`./catalog`)**: Ships roll logic, theme sets, rarity weights, and metadata with **zero SVG strings** so backends only store a ~180-byte JSON `spec`.

## Install

```bash
npm install @akairos/avatar-gacha
# or: pnpm add @akairos/avatar-gacha / bun add @akairos/avatar-gacha
```

## Usage 1: Deterministic Default Avatars (Zero Storage)

Replace default initials or identicons with one function call:

```ts
import { avatarDataUri, avatarSvg } from '@akairos/avatar-gacha';

// 1. Direct Data URI for <img src={src} /> — identical userId always gives the same avatar
const src = avatarDataUri(user.id, {
  shape: 'circle',
  tint: '#3B82F6', // Optional: override default #750EE4 accents with your brand color
});

// 2. Raw SVG string for SSR, API endpoints, or inline rendering
const svg = avatarSvg(user.email, {
  shape: 'circle',
  size: 128,
  sets: ['set-cat'], // Optional: restrict pool to cat-themed parts
});
```

## Usage 2: Interactive Gacha & Slot Locking (~180 B JSON)

Roll a lightweight `spec` on the server via `@akairos/avatar-gacha/catalog`, persist the JSON string in your database, and render it anywhere on demand. Part IDs are append-only and never deleted or renamed.

```ts
// Server-side: lightweight ./catalog subpath (no SVG strings bundled)
import {
  AVATAR_FUN_RARITY_WEIGHTS,
  rollAvatarSpec,
} from '@akairos/avatar-gacha/catalog';

const spec = rollAvatarSpec({
  seed: crypto.randomUUID(),
  rarityWeights: AVATAR_FUN_RARITY_WEIGHTS, // 55 / 27 / 13 / 5
  setIds: ['set-cat'],
  setGuarantee: 2, // Ensure at least 2 compatible parts from the selected set(s)
  locked: { face: 'face-cat' }, // Optional: keep user-locked slot IDs
  pity: {
    dryRare: 3,
    dryEpic: 8,
    dryLegendary: 15,
    rareAt: 5,
    epicAt: 12,
    legendaryAt: 25,
  },
});
```

```ts
// Client or SSR: render the persisted spec into SVG or Data URI
import { avatarToDataUri, renderAvatar } from '@akairos/avatar-gacha';

const svg = renderAvatar(spec, {
  shape: 'circle',
  size: 128,
  frame: false, // Optional: hide rarity border for cleaner profile avatars
  tint: '#3B82F6',
});

const dataUri = avatarToDataUri(svg);
```

## API Reference

### `generateAvatar(seed, options?)` / `avatarSvg` / `avatarDataUri`

`generateAvatar(seed, options)` returns `{ spec, svg, dataUri }`. `avatarSvg` and `avatarDataUri` return the `.svg` string and `.dataUri` string directly.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `shape` | `'square' \| 'circle'` | `'square'` | Square frame or circular clipped & scaled composition |
| `size` | `number` | `undefined` | Explicit SVG `width` / `height` in px (responsive when omitted) |
| `tint` | `string` | `'#750EE4'` | `#RRGGBB` hex color derived into 4 accent shades |
| `frame` | `boolean` | `false` (`generateAvatar`) / `true` (`renderAvatar`) | Draw the rarity border around the avatar |
| `sets` | `string[]` | `undefined` | Restrict/boost compatible parts from theme set IDs |
| `member` | `boolean` | `true` | Include member-flagged parts in the roll pool |
| `rarityWeights` | `Record<AvatarRarity, number>` | `AVATAR_FUN_RARITY_WEIGHTS` | Custom weights for `common` / `rare` / `epic` / `legendary` |
| `setGuarantee` | `number` | `sets?.length ? 2 : 0` | Minimum compatible set parts guaranteed when `sets` is non-empty |
| `title` | `string` | `undefined` | Adds `<title>` and `role="img"` for accessibility |
| `clipId` | `string` | `'avatar-circle'` | `<clipPath>` DOM ID used in `circle` mode (pass unique IDs when embedding inline SVGs) |

### `rollAvatarSpec(options?)` (`@akairos/avatar-gacha/catalog`)

| Option | Type | Description |
| --- | --- | --- |
| `seed` | `string \| number` | Deterministic seed string/number, or omit for `Math.random` |
| `locked` | `Partial<Record<AvatarSlot, string>>` | Slot overrides locked by the user (verified for compatibility) |
| `avoid` | `Partial<Record<AvatarSlot, string>>` | Previous roll parts to avoid repeating back-to-back |
| `pity` | `AvatarPityInput` | Streak counters (`dryRare`, `dryEpic`, `dryLegendary`) & hard thresholds (`rareAt`, `epicAt`, `legendaryAt`) |
| `setIds` | `string[]` | Theme set IDs to sample from |
| `setGuarantee` | `number` | Guaranteed compatible set parts per roll |
| `rarityWeights` | `Record<AvatarRarity, number>` | Rarity distribution (`AVATAR_FUN_RARITY_WEIGHTS` or `AVATAR_RARITY_WEIGHTS`) |
| `member` | `boolean` | Whether member parts can be rolled |

### Built-in Theme Sets

| Set ID | Label | Parts (Core + Extras) |
| --- | --- | :---: |
| `set-cat` | Cat | 10 + 0 |
| `set-cat-tabby` | Tabby | 3 + 2 |
| `set-cat-blue` | Blue | 3 + 2 |
| `set-cat-ragdoll` | Ragdoll | 3 + 2 |
| `set-cat-siamese` | Siamese | 3 + 2 |
| `set-cat-calico` | Calico | 3 + 2 |
| `set-winter-scarf` | Winter Scarf | 5 + 0 |

## License

MIT — [k7airos/avatar-gacha](https://github.com/k7airos/avatar-gacha)
