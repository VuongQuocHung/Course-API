import type pg from "pg";
import { createPool } from "../../src/db/pool.js";
import { resetDatabase } from "../../src/db/reset-database.js";
import { insertFixture } from "./fixture.js";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://course:course_dev@localhost:5433/course_reg_test";

let testPool: pg.Pool | undefined;

export function getTestPool(): pg.Pool {
  testPool ??= createPool(TEST_DATABASE_URL);
  return testPool;
}

export async function resetTestDatabase(): Promise<void> {
  await resetDatabase(getTestPool());
  await insertFixture(getTestPool());
}
