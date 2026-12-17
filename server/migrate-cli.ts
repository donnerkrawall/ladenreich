import { openDb } from './db/db';
import { migrate } from './db/migrate';

async function main(): Promise<void> {
  const db = await openDb();
  const applied = await migrate(db);
  console.log(`Datenbank: ${db.dialect}. Migrationen neu angewendet: ${applied.length}${applied.length ? ` (${applied.map((m) => m.name).join(', ')})` : ''}.`);
  await db.close();
}

main().catch((error) => {
  console.error('Migration fehlgeschlagen:', error);
  process.exit(1);
});
