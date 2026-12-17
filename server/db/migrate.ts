import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Db } from './db';

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'migrations');

export interface AppliedMigration {
  version: number;
  name: string;
}

/**
 * Wendet alle noch nicht ausgeführten SQL-Dateien aus server/db/migrations in Reihenfolge an.
 * Jede Migration läuft in einer eigenen Transaktion und wird in schema_migrations vermerkt.
 */
export async function migrate(db: Db, dir: string = MIGRATIONS_DIR): Promise<AppliedMigration[]> {
  await db.exec(
    'create table if not exists schema_migrations (version integer primary key, name text not null, applied_at timestamptz not null default now())',
  );
  const files = (await readdir(dir)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
  const done = await db.query<{ version: number }>('select version from schema_migrations');
  const applied = new Set(done.rows.map((r) => Number(r.version)));
  const freshly: AppliedMigration[] = [];

  for (const file of files) {
    const version = Number(file.split('_')[0]);
    if (applied.has(version)) continue;
    const sql = await readFile(join(dir, file), 'utf8');
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query('insert into schema_migrations (version, name) values ($1, $2)', [version, file]);
    });
    freshly.push({ version, name: file });
  }
  return freshly;
}

export { MIGRATIONS_DIR };
