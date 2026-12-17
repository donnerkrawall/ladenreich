/**
 * Datenbank-Schnittstelle. Die Spiellogik und die Repositories sprechen nur mit `Db`.
 * Lokal läuft PGlite (Postgres als WASM, in-process, ohne Installation).
 * Mit DATABASE_URL wird derselbe Code gegen eine echte Postgres-Instanz (z. B. Supabase) gefahren.
 */

export interface QueryResult<T> {
  rows: T[];
}

export interface Queryable {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>>;
  /** Mehrere Statements auf einmal (nur für Migrationen). */
  exec(text: string): Promise<void>;
}

export interface Db extends Queryable {
  dialect: 'pglite' | 'postgres';
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

function wrapPgError(error: unknown): never {
  if (error instanceof Error) throw error;
  throw new Error(String(error));
}

export async function openPgliteDb(dataDir = 'memory://'): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dataDir !== 'memory://') {
    const { mkdir } = await import('node:fs/promises');
    const { dirname, resolve } = await import('node:path');
    await mkdir(dirname(resolve(dataDir)), { recursive: true });
  }
  const pg = new PGlite(dataDir);
  await pg.waitReady;

  const wrap = (client: {
    query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }>;
    exec: (text: string) => Promise<unknown>;
  }): Queryable => ({
    async query<T>(text: string, params?: unknown[]): Promise<QueryResult<T>> {
      try {
        const res = await client.query(text, params as unknown[]);
        return { rows: res.rows as T[] };
      } catch (error) {
        wrapPgError(error);
      }
    },
    async exec(text: string): Promise<void> {
      await client.exec(text);
    },
  });

  const root = wrap(pg as unknown as { query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }>; exec: (text: string) => Promise<unknown> });
  return {
    dialect: 'pglite',
    query: root.query,
    exec: root.exec,
    async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
      return pg.transaction(async (tx) =>
        fn(
          wrap(
            tx as unknown as {
              query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }>;
              exec: (text: string) => Promise<unknown>;
            },
          ),
        ),
      ) as Promise<T>;
    },
    async close(): Promise<void> {
      await pg.close();
    },
  };
}

export async function openPostgresDb(connectionString: string): Promise<Db> {
  const { Pool } = await import('pg');
  const pool = new Pool({ connectionString });

  const wrap = (client: {
    query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }>;
  }): Queryable => ({
    async query<T>(text: string, params?: unknown[]): Promise<QueryResult<T>> {
      try {
        const res = await client.query(text, params);
        return { rows: res.rows as T[] };
      } catch (error) {
        wrapPgError(error);
      }
    },
    async exec(text: string): Promise<void> {
      await client.query(text);
    },
  });

  return {
    dialect: 'postgres',
    query: wrap(pool).query,
    exec: wrap(pool).exec,
    async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const result = await fn(wrap(client));
        await client.query('commit');
        return result;
      } catch (error) {
        await client.query('rollback').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

/** Öffnet die Datenbank laut Umgebung: DATABASE_URL → Postgres, sonst PGlite im Ordner PGDATA. */
export async function openDb(env: Record<string, string | undefined> = process.env): Promise<Db> {
  if (env.DATABASE_URL) return openPostgresDb(env.DATABASE_URL);
  return openPgliteDb(env.PGDATA || '.data/pglite');
}
