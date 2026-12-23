import mysql, { Pool, PoolConnection, RowDataPacket, ResultSetHeader } from "mysql2/promise";

declare global {
  // eslint-disable-next-line no-var
  var __pool: Pool | undefined;
}

export type Conn = Pool | PoolConnection;

export function pool(): Pool {
  if (!globalThis.__pool) {
    globalThis.__pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT ?? 3306),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      waitForConnections: true,
      connectionLimit: Number(process.env.DB_POOL_LIMIT ?? 5),
      timezone: "+07:00",
      decimalNumbers: false, // DECIMAL datang sebagai string, uang tidak boleh lewat float
      dateStrings: true,
    });
  }
  return globalThis.__pool;
}

export async function rows<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  c: Conn = pool(),
): Promise<T[]> {
  const [r] = await c.query<RowDataPacket[]>(sql, params);
  return r as T[];
}

export async function one<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  c: Conn = pool(),
): Promise<T | null> {
  const r = await rows<T>(sql, params, c);
  return r[0] ?? null;
}

export async function exec(sql: string, params: unknown[] = [], c: Conn = pool()): Promise<ResultSetHeader> {
  const [r] = await c.query<ResultSetHeader>(sql, params);
  return r;
}

export async function tx<T>(fn: (c: PoolConnection) => Promise<T>): Promise<T> {
  const c = await pool().getConnection();
  try {
    // READ COMMITTED: sesudah menunggu kunci FOR UPDATE, pembacaan berikutnya melihat data yang baru di-commit (bukan snapshot lama).
    await c.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
    await c.beginTransaction();
    const out = await fn(c);
    await c.commit();
    return out;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}
