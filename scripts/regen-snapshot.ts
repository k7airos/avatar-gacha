// 重新生成部件目录快照：改 catalog.ts 后运行，保证 tests 里的快照比对通过。
// 用法：node scripts/regen-snapshot.ts
import { writeFileSync } from 'node:fs';
import { avatarCatalogSnapshot } from '@akairos/avatar-gacha/catalog';

writeFileSync(new URL('../packages/avatar/catalog.snapshot.json', import.meta.url), `${JSON.stringify(avatarCatalogSnapshot(), null, 2)}\n`);
console.log('packages/avatar/catalog.snapshot.json 已重新生成');
