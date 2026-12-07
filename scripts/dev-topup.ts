// 本地调试工具：为本地访客账本充值抽取次数，并重置今日限额。
// 用法：
//   node scripts/dev-topup.ts                 # 默认给所有本地访客 +100 次并重置今日限额
//   node scripts/dev-topup.ts 50              # 给所有本地访客 +50 次
//   node scripts/dev-topup.ts 50 <guest-id>   # 给指定访客充值
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';

const args = process.argv.slice(2);
const amountArg = args.find(a => /^\d+$/.test(a));
const amount = amountArg ? Math.max(1, Number(amountArg)) : 100;
const targetGuestId = args.find(a => /^[0-9a-f-]{36}$/i.test(a));

const dir = process.env.NUXT_AVATAR_DATA_DIR || '.data';
const dbPath = join(dir, 'avatar-gacha.sqlite');

if (!existsSync(dbPath)) {
  mkdirSync(dir, { recursive: true });
  console.log(`本地账本尚不存在（${dbPath}）。启动一次开发服务并打开页面后会自动创建。`);
  process.exit(0);
}

const sqlite = new Database(dbPath);

interface GuestInfo {
  id: string;
  balance: number;
  rolls_today: number;
}

if (targetGuestId) {
  const row = sqlite.prepare('SELECT id, balance, rolls_today FROM guests WHERE id = ?').get(targetGuestId) as GuestInfo | undefined;
  if (!row) {
    console.error(`未找到访客：${targetGuestId}`);
    process.exit(1);
  }
  sqlite.prepare('UPDATE guests SET balance = balance + ?, rolls_today = 0 WHERE id = ?').run(amount, targetGuestId);
  const updated = sqlite.prepare('SELECT id, balance, rolls_today FROM guests WHERE id = ?').get(targetGuestId) as GuestInfo;
  console.log(`✓ 已为访客 ${updated.id.slice(0, 8)}... 充值 +${amount} 次！`);
  console.log(`  原余额：${row.balance} → 新余额：${updated.balance}（今日计数已清零）`);
} else {
  const all = sqlite.prepare('SELECT id, balance, rolls_today FROM guests ORDER BY created_at DESC').all() as GuestInfo[];
  if (all.length === 0) {
    console.log('账本中暂无访客数据，请先在浏览器中访问一次站点。');
    process.exit(0);
  }
  sqlite.prepare('UPDATE guests SET balance = balance + ?, rolls_today = 0').run(amount);
  const updatedAll = sqlite.prepare('SELECT id, balance, rolls_today FROM guests ORDER BY created_at DESC').all() as GuestInfo[];
  console.log(`✓ 已为全部 ${updatedAll.length} 个本地访客充值 +${amount} 次（今日已用次数清零）：`);
  for (const g of updatedAll) {
    console.log(`  - 访客 ${g.id.slice(0, 8)}...：当前余额 ${g.balance} 次`);
  }
}
