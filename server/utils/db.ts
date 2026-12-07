import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { GACHA_INITIAL_ROLLS } from '~/avatar/gacha-config.ts';

// 访客账本：guests 存每个游客的次数余额、邀请码与 GitHub 绑定，
// rolls 存每次抽取结果（分享链接按 rollId 只读公开），
// invites 存邀请关系（被邀请人是主键，终身只能被邀请一次）。三张小表，直接用 SQLite。
let _sqlite: Database.Database | null = null;

export interface GuestRow {
  id: string;
  balance: number;
  last_roll_id: string | null;
  last_roll_spec: string | null;
  day: string;
  rolls_today: number;
  ip_hash: string | null;
  created_at: number;
  invite_code: string | null;
  github_id: number | null;
  github_login: string | null;
  /** 已按贡献部件数发放过奖励的件数，新贡献登录时按差额补发。 */
  contributor_rewarded: number;
  /** 幸运色 #RRGGBB：渲染层替换品牌紫家族；null 为默认品牌紫。 */
  lucky_color: string | null;
  pity_rare: number;
  pity_epic: number;
  pity_legendary: number;
  refill_day: string;
}

export interface InviteRow {
  invitee_id: string;
  inviter_id: string;
  rewarded: 0 | 1;
  rewarded_at: number | null;
  created_at: number;
}

export function useSqlite() {
  if (_sqlite) return _sqlite;
  const config = useRuntimeConfig();
  const dir = String(config.avatarDataDir || '.data');
  const maxDbMb = Number(config.avatarMaxDbMb || 512);
  if (!Number.isSafeInteger(maxDbMb) || maxDbMb < 1) throw new Error('NUXT_AVATAR_MAX_DB_MB 必须是正整数。');
  mkdirSync(dir, { recursive: true });
  const sqlite = new Database(join(dir, 'avatar-gacha.sqlite'));
  // 数据只增不删，容量到限后 SQLite 拒绝写入；WAL 自动检查点后最多保留 16 MiB。
  const pageSize = sqlite.pragma('page_size', { simple: true }) as number;
  const maxPages = Math.floor(maxDbMb * 1024 * 1024 / pageSize);
  if ((sqlite.pragma(`max_page_count = ${maxPages}`, { simple: true }) as number) > maxPages) {
    sqlite.close();
    throw new Error('现有头像账本超过容量上限，请调整 NUXT_AVATAR_MAX_DB_MB。');
  }
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('journal_size_limit = 16777216');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS guests (
      id TEXT PRIMARY KEY,
      balance INTEGER NOT NULL DEFAULT ${GACHA_INITIAL_ROLLS},
      last_roll_id TEXT,
      last_roll_spec TEXT,
      day TEXT NOT NULL DEFAULT '',
      rolls_today INTEGER NOT NULL DEFAULT 0,
      ip_hash TEXT,
      created_at INTEGER NOT NULL,
      invite_code TEXT,
      github_id INTEGER,
      github_login TEXT,
      contributor_rewarded INTEGER NOT NULL DEFAULT 0,
      lucky_color TEXT,
      pity_rare INTEGER NOT NULL DEFAULT 0,
      pity_epic INTEGER NOT NULL DEFAULT 0,
      pity_legendary INTEGER NOT NULL DEFAULT 0,
      refill_day TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS rolls (
      id TEXT PRIMARY KEY,
      guest_id TEXT NOT NULL,
      spec TEXT NOT NULL,
      rarity TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS rolls_guest_idx ON rolls(guest_id);
    CREATE INDEX IF NOT EXISTS rolls_created_idx ON rolls(created_at);

    CREATE TABLE IF NOT EXISTS invites (
      invitee_id TEXT PRIMARY KEY,
      inviter_id TEXT NOT NULL,
      rewarded INTEGER NOT NULL DEFAULT 0,
      rewarded_at INTEGER,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS invites_inviter_idx ON invites(inviter_id, rewarded);
  `);
  // 旧库迁移：CREATE TABLE IF NOT EXISTS 不会给已存在的表补列，逐列判断后再 ALTER。
  const columns = new Set((sqlite.prepare('PRAGMA table_info(guests)').all() as { name: string }[]).map(column => column.name));
  if (!columns.has('invite_code')) sqlite.exec('ALTER TABLE guests ADD COLUMN invite_code TEXT');
  if (!columns.has('github_id')) sqlite.exec('ALTER TABLE guests ADD COLUMN github_id INTEGER');
  if (!columns.has('github_login')) sqlite.exec('ALTER TABLE guests ADD COLUMN github_login TEXT');
  if (!columns.has('contributor_rewarded')) sqlite.exec('ALTER TABLE guests ADD COLUMN contributor_rewarded INTEGER NOT NULL DEFAULT 0');
  if (!columns.has('lucky_color')) sqlite.exec('ALTER TABLE guests ADD COLUMN lucky_color TEXT');
  if (!columns.has('pity_rare')) sqlite.exec('ALTER TABLE guests ADD COLUMN pity_rare INTEGER NOT NULL DEFAULT 0');
  if (!columns.has('pity_epic')) sqlite.exec('ALTER TABLE guests ADD COLUMN pity_epic INTEGER NOT NULL DEFAULT 0');
  if (!columns.has('pity_legendary')) sqlite.exec('ALTER TABLE guests ADD COLUMN pity_legendary INTEGER NOT NULL DEFAULT 0');
  if (!columns.has('refill_day')) sqlite.exec("ALTER TABLE guests ADD COLUMN refill_day TEXT NOT NULL DEFAULT ''");
  sqlite.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS guests_invite_code_idx ON guests(invite_code);
    CREATE UNIQUE INDEX IF NOT EXISTS guests_github_id_idx ON guests(github_id);
  `);
  _sqlite = sqlite;
  return sqlite;
}

/** 发放次数：直接加余额并返回新余额，调用方负责包在事务里。 */
export function grantRolls(guestId: string, amount: number) {
  const sqlite = useSqlite();
  sqlite.prepare('UPDATE guests SET balance = balance + ? WHERE id = ?').run(amount, guestId);
  return (sqlite.prepare('SELECT balance FROM guests WHERE id = ?').get(guestId) as { balance: number }).balance;
}
