import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import type pg from "pg";
import "dotenv/config";
import { createPool } from "./pool.js";

async function readSqlFile(fileName: string): Promise<string> {
  return readFile(new URL(`../../sql/${fileName}`, import.meta.url), "utf8");
}

// Drops everything in the public schema and rebuilds it, so tests and dev start from a known state.
export async function resetDatabase(pool: pg.Pool, options: { shouldSeed?: boolean } = {}): Promise<void> {
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await pool.query(await readSqlFile("schema.sql"));
  if (options.shouldSeed) {
    await pool.query(await readSqlFile("seed.sql"));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  const pool = createPool(databaseUrl);
  await resetDatabase(pool, { shouldSeed: true });
  await pool.end();
  console.log("Database reset and seeded.");
}
