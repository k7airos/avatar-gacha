// 生成 README 展示用静态 SVG 素材：直接调用 @akairos/avatar-gacha 确定性渲染，零位图体积、零外部依赖。
// 用法：pnpm build:pkg && node scripts/gen-readme-assets.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AVATAR_CATALOG_VERSION,
  AVATAR_SETS,
  avatarPartsCompatible,
  generateAvatar,
  renderAvatar,
  rollAvatarSpec,
  type AvatarRarity,
  type AvatarSpecShape,
} from '@akairos/avatar-gacha';

const OUT_DIR = new URL('../docs/assets/', import.meta.url).pathname;
mkdirSync(OUT_DIR, { recursive: true });

const INK = '#12141A';
const MUTED = '#525764';
const MINERAL = '#FAF9F6';
const PORCELAIN = '#FFFFFF';
const HAIRLINE = '#D7D5CE';
const BRAND = '#750EE4';
const BRAND_SOFT = '#F3EAFF';
const MARKER = '#FFE45C';
const FONT_SANS = `ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif`;
const FONT_MONO = `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;

const RARITY_COLOR: Record<AvatarRarity, { bg: string; fg: string; border: string; label: string }> = {
  common: { bg: '#F2F1EC', fg: '#525764', border: '#C7C5BD', label: 'COMMON' },
  rare: { bg: '#F3EAFF', fg: '#750EE4', border: '#750EE4', label: 'RARE' },
  epic: { bg: '#12141A', fg: '#C7A4FF', border: '#12141A', label: 'EPIC' },
  legendary: { bg: '#FFE45C', fg: '#12141A', border: '#12141A', label: 'LEGENDARY' },
};

function esc(value: string): string {
  return value.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}

/** 将 renderAvatar 输出的根 <svg> 转为定位后的内嵌 <svg>。 */
function embedSvg(avatarSvgStr: string, x: number, y: number, size: number): string {
  return avatarSvgStr.replace(
    /^<svg[^>]*>/,
    `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 128 128" overflow="hidden">`,
  );
}

/** 构造已校验兼容性的 Spec，避免展示图出现部件冲突。 */
function makeSpec(
  rarity: AvatarRarity,
  palette: string,
  parts: AvatarSpecShape['parts'],
): AvatarSpecShape {
  const all = [palette, ...Object.values(parts)];
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      if (!avatarPartsCompatible(all[i]!, all[j]!)) {
        throw new Error(`展示配置存在部件冲突：${all[i]} vs ${all[j]}`);
      }
    }
  }
  return { v: AVATAR_CATALOG_VERSION, rarity, palette, parts };
}

/** 带直角错位投影的卡片容器。 */
function wireframeCard(x: number, y: number, w: number, h: number, shadow = 4, fill = PORCELAIN): string {
  return [
    `<rect x="${x + shadow}" y="${y + shadow}" width="${w}" height="${h}" fill="${INK}"/>`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${INK}" stroke-width="1.5"/>`,
  ].join('');
}

/** 小型标签胶囊（直角墨线风）。 */
function tagChip(x: number, y: number, text: string, opts?: { bg?: string; fg?: string; border?: string; w?: number; h?: number }): string {
  const h = opts?.h ?? 18;
  const w = opts?.w ?? Math.max(44, text.length * 6.4 + 14);
  const bg = opts?.bg ?? PORCELAIN;
  const fg = opts?.fg ?? INK;
  const border = opts?.border ?? INK;
  return [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bg}" stroke="${border}" stroke-width="1"/>`,
    `<text x="${x + w / 2}" y="${y + h / 2 + 3.5}" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="${fg}">${esc(text)}</text>`,
  ].join('');
}

function wrapRoot(width: number, height: number, body: string, title: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${body}</svg>\n`;
}

// 1. docs/assets/logo.svg (128x128) — 仓库主图标
function buildLogo(): string {
  const spec = makeSpec('rare', 'pal-brand', {
    bg: 'bg-lilac',
    face: 'face-cat',
    eyes: 'eyes-star',
    brows: 'brows-none',
    mouth: 'mouth-cat',
    hair: 'hair-none',
    accessory: 'acc-glasses',
    effect: 'fx-sparkle',
  });
  const avatar = renderAvatar(spec, { size: 112, shape: 'square', frame: true, clipId: 'clip-logo' });
  const inner = [
    `<rect x="10" y="10" width="112" height="112" fill="${INK}"/>`,
    embedSvg(avatar, 4, 4, 112),
    `<rect x="4" y="4" width="112" height="112" fill="none" stroke="${INK}" stroke-width="2.5"/>`,
  ].join('');
  return wrapRoot(128, 128, inner, 'avatar-gacha logo');
}

// 2. docs/assets/showcase-hero.svg (960x348) — 10 只精选角色横向陈列
function buildHero(): string {
  const items: Array<{ label: string; shape: 'square' | 'circle'; spec: AvatarSpecShape; tint?: string }> = [
    {
      label: 'CAT-TABBY',
      shape: 'square',
      spec: makeSpec('rare', 'pal-cat-tabby', {
        bg: 'bg-grid', face: 'face-cat-plain', eyes: 'eyes-cat-tabby', brows: 'brows-none',
        mouth: 'mouth-meow', hair: 'hair-cat-tabby', accessory: 'acc-none', effect: 'fx-sparkle',
      }),
    },
    {
      label: 'SYNTH-BOT',
      shape: 'circle',
      spec: makeSpec('epic', 'pal-cyber-night', {
        bg: 'bg-synth-horizon', face: 'face-bot', eyes: 'eyes-hud', brows: 'brows-bolt',
        mouth: 'mouth-smirk', hair: 'hair-none', accessory: 'acc-visor', effect: 'fx-vinyl-aura',
      }),
    },
    {
      label: 'WINTER',
      shape: 'square',
      spec: makeSpec('epic', 'pal-winter-scarf', {
        bg: 'bg-press', face: 'face-plump', eyes: 'eyes-round-brown', brows: 'brows-none',
        mouth: 'mouth-smile', hair: 'hair-bob-brown', accessory: 'acc-scarf-red', effect: 'fx-hello',
      }),
    },
    {
      label: 'RAGDOLL',
      shape: 'circle',
      spec: makeSpec('rare', 'pal-cat-ragdoll', {
        bg: 'bg-lilac', face: 'face-cat-plain', eyes: 'eyes-cat-ragdoll', brows: 'brows-none',
        mouth: 'mouth-meow', hair: 'hair-cat-ragdoll', accessory: 'acc-bell', effect: 'fx-heart-shape',
      }),
    },
    {
      label: 'SOLAR',
      shape: 'square',
      spec: makeSpec('legendary', 'pal-gold', {
        bg: 'bg-starfield', face: 'face-round', eyes: 'eyes-star', brows: 'brows-arch',
        mouth: 'mouth-grin', hair: 'hair-wolf', accessory: 'acc-shades-gold', effect: 'fx-crown',
      }),
    },
    {
      label: 'ELFIN-AIR',
      shape: 'circle',
      tint: '#059669',
      spec: makeSpec('rare', 'pal-caramel', {
        bg: 'bg-riso-halftone', face: 'face-elf', eyes: 'eyes-glint', brows: 'brows-arch',
        mouth: 'mouth-fangs', hair: 'hair-braids', accessory: 'acc-bandaid', effect: 'fx-paper-plane',
      }),
    },
    {
      label: 'POP-BUNS',
      shape: 'square',
      spec: makeSpec('common', 'pal-soft-pastel', {
        bg: 'bg-polka', face: 'face-egg', eyes: 'eyes-happy', brows: 'brows-bandaid',
        mouth: 'mouth-bubblegum', hair: 'hair-space-buns', accessory: 'acc-none', effect: 'fx-confetti',
      }),
    },
    {
      label: 'CALICO',
      shape: 'circle',
      spec: makeSpec('rare', 'pal-cat-calico', {
        bg: 'bg-sunrise', face: 'face-cat-plain', eyes: 'eyes-cat-calico', brows: 'brows-none',
        mouth: 'mouth-meow', hair: 'hair-cat-calico', accessory: 'acc-bowtie', effect: 'fx-rainbow',
      }),
    },
    {
      label: 'LIGHTNING',
      shape: 'square',
      spec: makeSpec('legendary', 'pal-royal-gold', {
        bg: 'bg-blocks', face: 'face-capsule', eyes: 'eyes-spiral', brows: 'brows-flame',
        mouth: 'mouth-grin', hair: 'hair-lightning', accessory: 'acc-camera', effect: 'fx-manga-speed',
      }),
    },
    {
      label: 'SIAMESE',
      shape: 'circle',
      spec: makeSpec('legendary', 'pal-cat-siamese', {
        bg: 'bg-deep-sea', face: 'face-cat', eyes: 'eyes-beast', brows: 'brows-none',
        mouth: 'mouth-cat', hair: 'hair-none', accessory: 'acc-monocle', effect: 'fx-halo',
      }),
    },
  ];

  const parts: string[] = [
    `<rect x="0" y="0" width="960" height="348" fill="${MINERAL}" stroke="${HAIRLINE}" stroke-width="1"/>`,
    // 顶部编辑栏
    `<rect x="20" y="16" width="920" height="34" fill="${PORCELAIN}" stroke="${INK}" stroke-width="1.5"/>`,
    `<rect x="28" y="24" width="18" height="18" fill="${BRAND}"/>`,
    `<text x="56" y="37" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" fill="${INK}">@AKAIROS/AVATAR-GACHA · 168 PARTS × 9 SLOTS · 7 THEME SETS · ZERO DEPENDENCIES</text>`,
    tagChip(828, 24, 'PURE SVG', { bg: MARKER, fg: INK, w: 98, h: 18 }),
  ];

  const cols = 5;
  const cardW = 168;
  const cardH = 128;
  const gapX = 20;
  const gapY = 16;
  const startX = 20;
  const startY = 66;

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);
    const r = RARITY_COLOR[item.spec.rarity];
    const svg = renderAvatar(item.spec, {
      size: 86,
      shape: item.shape,
      frame: true,
      tint: item.tint,
      clipId: `clip-hero-${idx}`,
    });
    parts.push(wireframeCard(x, y, cardW, cardH, 3));
    parts.push(embedSvg(svg, x + 41, y + 10, 86));
    parts.push(`<text x="${x + 12}" y="${y + 116}" font-family="${FONT_MONO}" font-size="10" font-weight="700" fill="${INK}">${esc(item.label)}</text>`);
    parts.push(tagChip(x + cardW - 68, y + 103, r.label, { bg: r.bg, fg: r.fg, border: r.border, w: 60, h: 17 }));
  });

  return wrapRoot(960, 348, parts.join(''), 'avatar-gacha showcase gallery');
}

// 3. docs/assets/preview-deterministic.svg (480x300) — 确定性种子映射
function buildDeterministic(): string {
  const seeds = [
    { seed: 'alice', tint: '#750EE4', role: 'USER #1042' },
    { seed: 'bob@acme.dev', tint: '#2563EB', role: 'EMAIL HASH' },
    { seed: 'kairos', tint: '#059669', role: 'HANDLE' },
    { seed: 'guest_42', tint: '#EA580C', role: 'ANON ID' },
  ];

  const parts: string[] = [
    `<rect x="0" y="0" width="480" height="300" fill="${MINERAL}" stroke="${HAIRLINE}" stroke-width="1"/>`,
    `<text x="20" y="30" font-family="${FONT_SANS}" font-size="14" font-weight="800" fill="${INK}">Deterministic Seed → Unique Avatar</text>`,
    `<text x="20" y="48" font-family="${FONT_MONO}" font-size="10.5" fill="${MUTED}">FNV-1a + Mulberry32 · Same userId always returns identical SVG</text>`,
  ];

  const cardW = 100;
  const cardH = 166;
  const gap = 13;
  seeds.forEach((item, idx) => {
    const x = 20 + idx * (cardW + gap);
    const y = 66;
    const { svg } = generateAvatar(item.seed, {
      shape: 'circle',
      size: 76,
      tint: item.tint,
      clipId: `clip-det-${idx}`,
    });
    parts.push(wireframeCard(x, y, cardW, cardH, 3));
    parts.push(tagChip(x + 10, y + 10, `"${item.seed}"`, { bg: BRAND_SOFT, fg: INK, border: INK, w: 80, h: 20 }));
    parts.push(`<line x1="${x + 50}" y1="${y + 32}" x2="${x + 50}" y2="${y + 42}" stroke="${INK}" stroke-width="1.5"/>`);
    parts.push(embedSvg(svg, x + 12, y + 46, 76));
    parts.push(`<rect x="${x + 12}" y="${y + 134}" width="10" height="10" fill="${item.tint}" stroke="${INK}" stroke-width="1"/>`);
    parts.push(`<text x="${x + 28}" y="${y + 143}" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="${MUTED}">${esc(item.role)}</text>`);
  });

  // 底部一行调用示例条
  parts.push(wireframeCard(20, 248, 440, 34, 3, INK));
  parts.push(`<text x="34" y="269" font-family="${FONT_MONO}" font-size="11" font-weight="700" fill="${MARKER}">const</text>`);
  parts.push(`<text x="74" y="269" font-family="${FONT_MONO}" font-size="11" fill="${PORCELAIN}">src = avatarDataUri(user.id, { shape: 'circle' });</text>`);

  return wrapRoot(480, 300, parts.join(''), 'Deterministic default avatars from user seeds');
}

// 4. docs/assets/preview-sets.svg (480x300) — 7 套内置主题套装
function buildSets(): string {
  const specs: Array<{ id: string; title: string; spec: AvatarSpecShape }> = [
    {
      id: 'set-cat',
      title: 'Cat',
      spec: makeSpec('legendary', 'pal-brand', {
        bg: 'bg-lilac', face: 'face-cat', eyes: 'eyes-beast', brows: 'brows-none',
        mouth: 'mouth-cat', hair: 'hair-none', accessory: 'acc-bell', effect: 'fx-sparkle',
      }),
    },
    {
      id: 'set-cat-tabby',
      title: 'Tabby',
      spec: makeSpec('rare', 'pal-cat-tabby', {
        bg: 'bg-note', face: 'face-cat-plain', eyes: 'eyes-cat-tabby', brows: 'brows-none',
        mouth: 'mouth-meow', hair: 'hair-cat-tabby', accessory: 'acc-none', effect: 'fx-none',
      }),
    },
    {
      id: 'set-cat-blue',
      title: 'Blue',
      spec: makeSpec('rare', 'pal-cat-blue', {
        bg: 'bg-mist', face: 'face-cat-plain', eyes: 'eyes-cat-blue', brows: 'brows-none',
        mouth: 'mouth-meow', hair: 'hair-cat-blue', accessory: 'acc-none', effect: 'fx-none',
      }),
    },
    {
      id: 'set-cat-ragdoll',
      title: 'Ragdoll',
      spec: makeSpec('rare', 'pal-cat-ragdoll', {
        bg: 'bg-polka', face: 'face-cat-plain', eyes: 'eyes-cat-ragdoll', brows: 'brows-none',
        mouth: 'mouth-meow', hair: 'hair-cat-ragdoll', accessory: 'acc-none', effect: 'fx-none',
      }),
    },
    {
      id: 'set-cat-siamese',
      title: 'Siamese',
      spec: makeSpec('rare', 'pal-cat-siamese', {
        bg: 'bg-grid', face: 'face-cat-plain', eyes: 'eyes-cat-siamese', brows: 'brows-none',
        mouth: 'mouth-meow', hair: 'hair-cat-siamese', accessory: 'acc-none', effect: 'fx-none',
      }),
    },
    {
      id: 'set-cat-calico',
      title: 'Calico',
      spec: makeSpec('rare', 'pal-cat-calico', {
        bg: 'bg-sunrise', face: 'face-cat-plain', eyes: 'eyes-cat-calico', brows: 'brows-none',
        mouth: 'mouth-meow', hair: 'hair-cat-calico', accessory: 'acc-none', effect: 'fx-none',
      }),
    },
    {
      id: 'set-winter-scarf',
      title: 'Winter Scarf',
      spec: makeSpec('epic', 'pal-winter-scarf', {
        bg: 'bg-press', face: 'face-plump', eyes: 'eyes-round-brown', brows: 'brows-none',
        mouth: 'mouth-smile', hair: 'hair-bob-brown', accessory: 'acc-scarf-red', effect: 'fx-hello',
      }),
    },
  ];

  // 验证列表长度与库内 AVATAR_SETS 一致
  if (specs.length !== AVATAR_SETS.length) {
    throw new Error(`套装数量不一致：${specs.length} vs ${AVATAR_SETS.length}`);
  }

  const parts: string[] = [
    `<rect x="0" y="0" width="480" height="300" fill="${MINERAL}" stroke="${HAIRLINE}" stroke-width="1"/>`,
    `<text x="20" y="30" font-family="${FONT_SANS}" font-size="14" font-weight="800" fill="${INK}">7 Curated Theme Sets (setGuarantee: 2)</text>`,
    `<text x="20" y="48" font-family="${FONT_MONO}" font-size="10.5" fill="${MUTED}">Guaranteed coherent parts · Strict occlusion allowlists</text>`,
  ];

  const cardW = 100;
  const cardH = 104;
  const gapX = 13;
  const gapY = 12;

  specs.forEach((item, idx) => {
    const isTop = idx < 4;
    const rowIdx = isTop ? idx : idx - 4;
    const xOffset = isTop ? 20 : 76;
    const x = xOffset + rowIdx * (cardW + gapX);
    const y = isTop ? 64 : 64 + cardH + gapY;
    const svg = renderAvatar(item.spec, { size: 70, shape: 'square', frame: true, clipId: `clip-set-${idx}` });
    parts.push(wireframeCard(x, y, cardW, cardH, 3));
    parts.push(embedSvg(svg, x + 15, y + 8, 70));
    parts.push(`<text x="${x + 50}" y="${y + 93}" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" fill="${INK}">${esc(item.title)}</text>`);
  });

  return wrapRoot(480, 300, parts.join(''), '7 built-in avatar theme sets');
}

// 5. docs/assets/preview-tint-shape.svg (480x300) — 方圆双形态与品牌色自适应
function buildTintAndShape(): string {
  const spec = makeSpec('rare', 'pal-brand', {
    bg: 'bg-grid',
    face: 'face-egg',
    eyes: 'eyes-big',
    brows: 'brows-arch',
    mouth: 'mouth-smile',
    hair: 'hair-ponytail',
    accessory: 'acc-headphones',
    effect: 'fx-sparkle',
  });
  const tints = [
    { hex: '#750EE4', name: 'BRAND' },
    { hex: '#2563EB', name: 'OCEAN' },
    { hex: '#059669', name: 'MINT' },
    { hex: '#EA580C', name: 'EMBER' },
  ];

  const parts: string[] = [
    `<rect x="0" y="0" width="480" height="300" fill="${MINERAL}" stroke="${HAIRLINE}" stroke-width="1"/>`,
    `<text x="20" y="30" font-family="${FONT_SANS}" font-size="14" font-weight="800" fill="${INK}">Dual Shape &amp; Dynamic Brand Tint</text>`,
    `<text x="20" y="48" font-family="${FONT_MONO}" font-size="10.5" fill="${MUTED}">Same spec rendered as framed Square (top) &amp; frameless Circle (bottom)</text>`,
  ];

  const colW = 100;
  const gapX = 13;
  tints.forEach((t, idx) => {
    const x = 20 + idx * (colW + gapX);
    const sq = renderAvatar(spec, { size: 74, shape: 'square', frame: true, tint: t.hex, clipId: `clip-sq-${idx}` });
    const ci = renderAvatar(spec, { size: 74, shape: 'circle', frame: false, tint: t.hex, clipId: `clip-ci-${idx}` });

    parts.push(wireframeCard(x, 64, colW, 218, 3));
    parts.push(embedSvg(sq, x + 13, 74, 74));
    parts.push(embedSvg(ci, x + 13, 160, 74));
    parts.push(`<rect x="${x + 12}" y="250" width="12" height="12" fill="${t.hex}" stroke="${INK}" stroke-width="1"/>`);
    parts.push(`<text x="${x + 29}" y="260" font-family="${FONT_MONO}" font-size="10" font-weight="700" fill="${INK}">${esc(t.hex)}</text>`);
  });

  return wrapRoot(480, 300, parts.join(''), 'Square and circle shapes with brand tint');
}

// 6. docs/assets/preview-rarities.svg (480x300) — 四档稀有度与软硬保底
function buildRarities(): string {
  const tiers: Array<{ rarity: AvatarRarity; odds: string; sub: string; spec: AvatarSpecShape }> = [
    {
      rarity: 'common',
      odds: '55%',
      sub: 'Baseline',
      spec: makeSpec('common', 'pal-note', {
        bg: 'bg-note', face: 'face-round', eyes: 'eyes-dot', brows: 'brows-flat',
        mouth: 'mouth-smile', hair: 'hair-crop', accessory: 'acc-none', effect: 'fx-none',
      }),
    },
    {
      rarity: 'rare',
      odds: '27%',
      sub: 'Pity <= 5',
      spec: makeSpec('rare', 'pal-sky', {
        bg: 'bg-editor', face: 'face-shield', eyes: 'eyes-wink', brows: 'brows-thick',
        mouth: 'mouth-teeth', hair: 'hair-bob', accessory: 'acc-round-glasses', effect: 'fx-sparkle',
      }),
    },
    {
      rarity: 'epic',
      odds: '13%',
      sub: 'Pity <= 12',
      spec: makeSpec('epic', 'pal-brand', {
        bg: 'bg-terminal', face: 'face-capsule', eyes: 'eyes-star', brows: 'brows-raised',
        mouth: 'mouth-smirk', hair: 'hair-mohawk', accessory: 'acc-cyber-globes', effect: 'fx-orbit',
      }),
    },
    {
      rarity: 'legendary',
      odds: '5%',
      sub: 'Pity <= 25',
      spec: makeSpec('legendary', 'pal-gold', {
        bg: 'bg-starfield', face: 'face-cat', eyes: 'eyes-beast', brows: 'brows-none',
        mouth: 'mouth-cat', hair: 'hair-none', accessory: 'acc-shades-gold', effect: 'fx-crown',
      }),
    },
  ];

  // 快速校验 rollAvatarSpec 可正常运行，确认保底导出在构建产物内可用
  void rollAvatarSpec({ seed: 'readme-rarity-verify' });

  const parts: string[] = [
    `<rect x="0" y="0" width="480" height="300" fill="${MINERAL}" stroke="${HAIRLINE}" stroke-width="1"/>`,
    `<text x="20" y="30" font-family="${FONT_SANS}" font-size="14" font-weight="800" fill="${INK}">4 Rarity Frames &amp; Soft / Hard Pity</text>`,
    `<text x="20" y="48" font-family="${FONT_MONO}" font-size="10.5" fill="${MUTED}">Fun-mode odds (55 / 27 / 13 / 5) with streak protection</text>`,
  ];

  const cardW = 100;
  const cardH = 166;
  const gap = 13;
  tiers.forEach((t, idx) => {
    const x = 20 + idx * (cardW + gap);
    const y = 66;
    const style = RARITY_COLOR[t.rarity];
    const svg = renderAvatar(t.spec, { size: 76, shape: 'square', frame: true, clipId: `clip-rar-${idx}` });
    parts.push(wireframeCard(x, y, cardW, cardH, 3));
    parts.push(embedSvg(svg, x + 12, y + 10, 76));
    parts.push(tagChip(x + 12, y + 96, `${style.label}`, { bg: style.bg, fg: style.fg, border: style.border, w: 76, h: 19 }));
    parts.push(`<text x="${x + 50}" y="${y + 132}" text-anchor="middle" font-family="${FONT_SANS}" font-size="13" font-weight="800" fill="${INK}">${esc(t.odds)}</text>`);
    parts.push(`<text x="${x + 50}" y="${y + 150}" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" fill="${MUTED}">${esc(t.sub)}</text>`);
  });

  parts.push(wireframeCard(20, 248, 440, 34, 3, BRAND_SOFT));
  parts.push(`<text x="240" y="269" text-anchor="middle" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" fill="${INK}">AVATAR_FUN_RARITY_WEIGHTS · Hard pity guaranteed at 5 / 12 / 25 rolls</text>`);

  return wrapRoot(480, 300, parts.join(''), '4 rarity frames and pity thresholds');
}

const files: Array<[string, string]> = [
  ['logo.svg', buildLogo()],
  ['showcase-hero.svg', buildHero()],
  ['preview-deterministic.svg', buildDeterministic()],
  ['preview-sets.svg', buildSets()],
  ['preview-tint-shape.svg', buildTintAndShape()],
  ['preview-rarities.svg', buildRarities()],
];

for (const [name, content] of files) {
  const path = join(OUT_DIR, name);
  writeFileSync(path, content, 'utf8');
  console.log(`Generated ${name} (${Buffer.byteLength(content, 'utf8')} bytes)`);
}
