<div align="center">
  <img src="docs/assets/logo.svg" alt="avatar-gacha Logo" width="96" height="96" />
  <h1>avatar-gacha</h1>
  <p>
    <strong>Zero-dependency hand-drawn SVG avatar generator &amp; fun avatar gacha playground.</strong><br />
    <strong>168 hand-drawn parts × 9 slots × 7 theme sets × soft/hard pity.</strong> Replace generic default user avatars in one line, or ship an interactive avatar gacha.
  </p>
  <p>
    <strong>English</strong> | <a href="README.zh-CN.md">简体中文</a>
  </p>
  <p>
    <a href="packages/avatar/README.md"><img src="https://img.shields.io/badge/npm-%40akairos%2Favatar--gacha-750EE4?logo=npm&logoColor=white" alt="@akairos/avatar-gacha" /></a>
    <a href="https://github.com/k7airos/avatar-gacha/actions/workflows/ci.yml"><img src="https://github.com/k7airos/avatar-gacha/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="packages/avatar/package.json"><img src="https://img.shields.io/badge/Dependencies-0-16A34A" alt="Zero Dependencies" /></a>
    <a href="packages/avatar/src/catalog.ts"><img src="https://img.shields.io/badge/Parts-168%20%C3%97%209%20Slots-111827" alt="168 Parts across 9 Slots" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT License" /></a>
  </p>
</div>

---

<p align="center">
  <img src="docs/assets/showcase-hero.svg" alt="avatar-gacha hand-drawn SVG avatars across sets, rarities, shapes, and brand tints" width="100%" /><br />
  <sub><strong>168 Hand-Drawn Parts · 7 Theme Sets · Pure SVG</strong> — Deterministic default avatars or collectible gacha characters with built-in occlusion rules</sub>
</p>

> **Core Package:** Everything powers **[`@akairos/avatar-gacha`](packages/avatar/README.md)** (`packages/avatar`) — a zero-dependency TypeScript/SVG package (`~45 kB` packed) with both a drop-in renderer (`.`) and a server-only roll engine (`./catalog`).

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/preview-deterministic.svg" alt="One-line deterministic default avatars from user seeds" width="100%" /><br />
      <sub><strong>One-Line Default Avatars</strong> · Same <code>userId</code> or <code>email</code> always produces the same avatar with zero DB storage</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/preview-sets.svg" alt="7 built-in curated avatar theme sets" width="100%" /><br />
      <sub><strong>7 Built-in Theme Sets</strong> · Cat, 5 cat breeds &amp; Winter Scarf with guaranteed set coherence</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/preview-tint-shape.svg" alt="Dual square and circle shapes with dynamic brand tint" width="100%" /><br />
      <sub><strong>Square / Circle &amp; Brand Tint</strong> · Circle crop scales &amp; closes shoulders; <code>tint</code> adapts accent shades</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/preview-rarities.svg" alt="4 rarity frames with soft and hard pity thresholds" width="100%" /><br />
      <sub><strong>4 Rarity Tiers &amp; Pity System</strong> · Fun-mode odds (55/27/13/5) with hard pity at 5 / 12 / 25 rolls</sub>
    </td>
  </tr>
</table>

## Quick Start (`@akairos/avatar-gacha`)

Install the standalone package in any Node.js, browser, or Edge project:

```bash
npm install @akairos/avatar-gacha
# or: pnpm add @akairos/avatar-gacha / bun add @akairos/avatar-gacha
```

### 1. Drop-in Deterministic Default Avatars (Zero Storage)

Pass any `user.id`, `email`, or handle — identical inputs always yield the exact same avatar:

```ts
import { avatarDataUri, avatarSvg } from '@akairos/avatar-gacha';

// Ready for <img src={src} /> with zero database columns
const src = avatarDataUri(user.id, {
  shape: 'circle',
  tint: '#3B82F6', // Optional: recolor default brand purple to your app's primary color
});

// Or output raw SVG string in SSR / Edge / API routes
const svg = avatarSvg(user.email, {
  shape: 'circle',
  size: 128,
  sets: ['set-cat'], // Optional: restrict to cat-themed parts
});
```

### 2. Interactive Gacha & Slot Locking (~180 B JSON Storage)

Store only the compact `spec` JSON (~180 bytes) in your database. Part IDs are append-only, so saved specs render permanently across upgrades:

```ts
// Server: import lightweight ./catalog (zero SVG art strings)
import { AVATAR_FUN_RARITY_WEIGHTS, rollAvatarSpec } from '@akairos/avatar-gacha/catalog';

const spec = rollAvatarSpec({
  seed: crypto.randomUUID(),
  rarityWeights: AVATAR_FUN_RARITY_WEIGHTS, // { common: 55, rare: 27, epic: 13, legendary: 5 }
  setIds: ['set-cat'],
  setGuarantee: 2, // Guarantees at least 2 compatible set parts per roll
  locked: { face: 'face-cat' },
  pity: { dryRare: 3, dryEpic: 8, dryLegendary: 15, rareAt: 5, epicAt: 12, legendaryAt: 25 },
});
```

```ts
// Client / SSR: render the stored spec to SVG or Data URI
import { avatarToDataUri, renderAvatar } from '@akairos/avatar-gacha';

const svg = renderAvatar(spec, {
  shape: 'circle',
  size: 128,
  frame: true,
  tint: '#3B82F6',
});

const dataUri = avatarToDataUri(svg);
```

### Entrypoint Architecture

| Import Path | Payload | Purpose |
| --- | --- | --- |
| `@akairos/avatar-gacha` | Full renderer + catalog | Client components, SSR, static SVG / Data URI generation (`generateAvatar`, `avatarSvg`, `avatarDataUri`, `renderAvatar`) |
| `@akairos/avatar-gacha/catalog` | Metadata & roll logic only | Pure backend rolling, slot locking, validation & odds checks with zero SVG strings (`rollAvatarSpec`, `AVATAR_PARTS`, `AVATAR_SETS`) |

See [`packages/avatar/README.md`](packages/avatar/README.md) for the full options & TypeScript API reference.

## Why `avatar-gacha`?

Most apps fall back to geometric identicons, two-letter monogram circles, or external HTTP avatar APIs. `@akairos/avatar-gacha` gives user accounts genuine personality without network calls or runtime bloat:

| Dimension | `@akairos/avatar-gacha` | Identicons / Monograms | Hosted Avatar APIs |
| --- | --- | --- | --- |
| **Runtime & Deps** | Zero dependencies, pure TypeScript string SVG (`~45 kB` packed) | Lightweight, repetitive geometry | External HTTP request per avatar load |
| **Visual Character** | **168** illustrated parts with occlusion guards (zero clipping glitches) | Abstract grids or plain text initials | Fixed presets, harder to customize |
| **Privacy & Offline** | 100% local & deterministic (`FNV-1a` + `Mulberry32`) | Local | Leaks user identifiers or hits rate limits |
| **Brand & Shape Fit** | Native square & circle framing + 4-shade dynamic `tint` derivation | Basic palette | Limited or paid styling |
| **Engagement Loop** | Built-in rarity tiers, soft/hard pity, slot locking & theme sets | None | Static only |
| **License** | **MIT** | Varies | Commercial / SaaS restrictions |

## Catalog & Theme Sets

The library ships **168 hand-drawn parts** across **9 slots** and **4 rarity tiers** (`common`: 75, `rare`: 47, `epic`: 27, `legendary`: 19):

| Slot | Prefix | Count | Role in Composition |
| --- | --- | :---: | --- |
| `bg` | `bg-` | 17 | Backdrop patterns (grid, terminal, riso halftone, synth horizon, starfield, sunrise, etc.) |
| `palette` | `pal-` | 22 | Coordinated skin, ink, hair, shirt, cheek & accent colors |
| `face` | `face-` | 13 | Head silhouette (human, elfin, retro bot & feline bases) |
| `eyes` | `eyes-` | 22 | Expressions, hypno spirals, cyber reticles, starlight & breed-specific eyes |
| `brows` | `brows-` | 10 | Brow posture, bandaid, bolt & flame moods |
| `mouth` | `mouth-` | 14 | Expressions, smiles, fangs, bubblegum & meows |
| `hair` | `hair-` | 24 | Layered back + front hairstyles (space buns, hime, braids, lightning & cat tufts) |
| `accessory` | `acc-` | 25 | Glasses, cyber visor, head duckling, rangefinder camera, red scarf, cyber globes, bell |
| `effect` | `fx-` | 21 | Vinyl aura, paper plane, confetti, speedlines, raincloud, retro popup, halos & crown |

### Built-in Theme Sets (`sets` / `setIds`)

| Set ID | Name | Core + Extras | Highlights |
| --- | --- | :---: | --- |
| `set-cat` | Cat | 10 + 0 | Complete feline faces, beast eyes, cat mouth & all 5 breed palettes |
| `set-cat-tabby` | Tabby | 3 + 2 | Warm tabby stripes palette, ear tufts & matching eyes |
| `set-cat-blue` | Blue | 3 + 2 | British Shorthair slate-blue palette, fur & eyes |
| `set-cat-ragdoll` | Ragdoll | 3 + 2 | Cream-and-seal Ragdoll markings with blue eyes |
| `set-cat-siamese` | Siamese | 3 + 2 | Classic pointed Siamese coat, tuft & almond eyes |
| `set-cat-calico` | Calico | 3 + 2 | Tri-color Calico patches, matching fur & bright eyes |
| `set-winter-scarf` | Winter Scarf | 5 + 0 | Cozy cream palette, round cheeks, brown bob & signature red scarf |

## Interactive Web App (Nuxt 4 Playground)

The root workspace hosts a zero-signup **avatar gacha showcase web app** built with Nuxt 4, `@akairos/design`, and single-node SQLite (`better-sqlite3`):

| Area | Highlights |
| --- | --- |
| **Low-Friction Economy** | **50** starter rolls on arrival; daily auto-refill to **30**; `55 / 27 / 13 / 5` fun odds with soft/hard pity (`Rare ≤ 5`, `Epic ≤ 12`, `Legendary ≤ 25`) |
| **9-Slot Lock & Sets** | Click any trait row to lock/unlock (`common`/`rare` lock free, `epic`/`legendary` `+1` roll cost), plus one-click unlock all and theme set chips |
| **Dual Export & Tint** | Live Square/Circle switcher, custom `#RRGGBB` lucky tint picker, one-click `1024px` PNG & crisp raw SVG export |
| **History & Share Card** | Session filmstrip keeps the last 10 pulls for comparison; every roll generates a 1-day read-only share card (`/r/<id>/`) with full 9-slot recipe |
| **Part Gallery & Growth** | Filterable 168-part catalog with lightbox try-on preview & set shuffler; optional invite claim bonus and GitHub OAuth account persistence |

### Repository Structure

```text
avatar-gacha/
├── packages/avatar/          # @akairos/avatar-gacha zero-dependency npm package
│   ├── src/                  # catalog.ts, parts.ts, render.ts, roll.ts, rng.ts, entrypoints
│   └── catalog.snapshot.json # Append-only compatibility snapshot verified by Vitest
├── app/                      # Nuxt 4 frontend (AvatarRoller, PartGallery, ShareCard, composables)
├── server/                   # Guest cookie auth, CSRF, rate limit, SQLite ledger, invite & OAuth APIs
├── docs/assets/              # Deterministic SVG visuals generated from @akairos/avatar-gacha
├── scripts/                  # Asset generation, part preview, set odds balance & snapshot scripts
└── tests/                    # 419 Vitest specs (part rendering, occlusion rules, pity & odds balance)
```

## Local Development

**Prerequisites:** Node.js `>= 20` and `pnpm` `10`.

```bash
pnpm install
cp .env.example .env
pnpm dev          # Start Nuxt 4 dev server at http://localhost:4599
```

### Common Commands

```bash
pnpm test                           # Build @akairos/avatar-gacha and run all 419 Vitest tests
pnpm build                          # Build npm package and Nuxt 4 production output
pnpm build:pkg                      # Build packages/avatar only
pnpm dev:topup [count]              # Dev helper: top up guest roll balance & reset daily cap
node scripts/regen-snapshot.ts      # Regenerate packages/avatar/catalog.snapshot.json after catalog edits
node scripts/preview-part.ts <id>   # Generate square/circle random-combo preview HTML in preview/
node scripts/report-set-odds.ts     # Audit Monte Carlo odds balance across theme sets
node scripts/gen-readme-assets.ts   # Regenerate docs/assets/*.svg showcase graphics
```

### Environment Variables

Copy `.env.example` to `.env`. All external integrations are disabled by default and never block local runs:

| Variable | Description |
| --- | --- |
| `NUXT_PUBLIC_SITE_URL` | Public site origin used for CSRF, Origin checks & OAuth callbacks (default `http://localhost:4599`) |
| `NUXT_AVATAR_DATA_DIR` | SQLite storage directory (default `.data`) |
| `NUXT_AVATAR_TRUSTED_PROXIES` | Comma-separated exact IPs or IPv4 CIDRs for reverse proxy rate limiting; leave blank for direct connections |
| `NUXT_AVATAR_MAX_DB_MB` | Maximum SQLite database size in MiB (default `512`) |
| `NUXT_GITHUB_CLIENT_ID` / `NUXT_GITHUB_CLIENT_SECRET` | Optional GitHub OAuth App credentials to enable sign-in persistence |
| `NUXT_PUBLIC_PULSE_HOST` / `NUXT_PUBLIC_PULSE_WEBSITE_ID` | Optional analytics configuration; silently disabled when unset |

## Contributing

Contributions of new hand-drawn SVG parts, curated theme sets, or generator improvements are warmly welcome!

- Keep the `128×128` flat-fill + `3px` ink stroke style inside the circle-safe radius (`R ≤ 52` around `(64, 60)`).
- Never delete or rename existing part IDs; always declare `allow` rules for occlusion-safe combinations.
- Run `pnpm build:pkg && node scripts/regen-snapshot.ts && pnpm test` before opening a PR.

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the complete authoring checklist and attribution guide.

<p align="center">
  <a href="packages/avatar/README.md"><img src="https://img.shields.io/badge/Package-%40akairos%2Favatar--gacha-750EE4" alt="@akairos/avatar-gacha" /></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-Welcome-16A34A" alt="PRs Welcome" /></a>
  <a href="https://github.com/k7airos/avatar-gacha/issues"><img src="https://img.shields.io/badge/Issues-GitHub-111827" alt="GitHub Issues" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT License" /></a>
</p>

---

## License

Licensed under the **MIT License** — see [`LICENSE`](LICENSE).
