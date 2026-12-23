// npx tsx scripts/apply-sql.ts sql/<file>.sql
import "dotenv/config";
import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Pakai: npx tsx scripts/apply-sql.ts sql/<file>.sql");
  const sql = readFileSync(file, "utf8");
  const c = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 3306),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });
  try {
    await c.query(sql);
    console.log(`✓ ${file}`);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
