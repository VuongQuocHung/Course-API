import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createPool } from "../src/db/pool.js";
import { getTestPool, resetTestDatabase } from "./helpers/test-database.js";

const app = createApp({ pool: getTestPool(), tuitionPerCredit: 500000 });
const TOO_BIG_FOR_INT = 3_000_000_000;

// One shared pool for the whole file: close it once, after every describe has finished.
afterAll(() => getTestPool().end());

describe("input hardening", () => {
  beforeEach(resetTestDatabase);

  it("rejects ids larger than a PostgreSQL INT with 400", async () => {
    const responses = await Promise.all([
      request(app).get(`/students/${TOO_BIG_FOR_INT}/enrollments`).query({ semester: "2026-1" }),
      request(app).get(`/students/${TOO_BIG_FOR_INT}/tuition`).query({ semester: "2026-1" }),
      request(app).delete(`/enrollments/${TOO_BIG_FOR_INT}`),
      request(app).post("/enrollments").send({ studentId: TOO_BIG_FOR_INT, sectionId: 1 }),
      request(app).post("/enrollments").send({ studentId: 1, sectionId: TOO_BIG_FOR_INT }),
    ]);
    for (const response of responses) {
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("rejects POST /enrollments without a JSON body with 400", async () => {
    const noBody = await request(app).post("/enrollments");
    const textBody = await request(app).post("/enrollments").set("Content-Type", "text/plain").send("hello");
    for (const response of [noBody, textBody]) {
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });
});

describe("locking is observable", () => {
  beforeEach(resetTestDatabase);

  // FOR NO KEY UPDATE conflicts with the service's FOR UPDATE but not with the FOR KEY SHARE that an INSERT's
  // foreign key takes. So the request only waits if the service itself locks the row, not merely because of the FK.
  async function expectRequestWaitsForRowLock(lockSql: string): Promise<void> {
    const holder = await getTestPool().connect();
    await holder.query("BEGIN");
    await holder.query(lockSql);
    let isSettled = false;
    const pending = request(app)
      .post("/enrollments")
      .send({ studentId: 1, sectionId: 1 })
      .then((response) => {
        isSettled = true;
        return response;
      });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(isSettled).toBe(false);
    await holder.query("COMMIT");
    holder.release();
    expect((await pending).status).toBe(201);
  }

  it("registration waits while another transaction holds the student row", async () => {
    await expectRequestWaitsForRowLock("SELECT id FROM students WHERE id = 1 FOR NO KEY UPDATE");
  });

  it("registration waits while another transaction holds the section row", async () => {
    await expectRequestWaitsForRowLock("SELECT id FROM sections WHERE id = 1 FOR NO KEY UPDATE");
  });
});

describe("connection pool", () => {
  it("survives a database connection dropped while idle", async () => {
    const pool = createPool(process.env.TEST_DATABASE_URL ?? "postgres://course:course_dev@localhost:5433/course_reg_test");
    const client = await pool.connect();
    const { rows } = await client.query<{ pid: number }>("SELECT pg_backend_pid() AS pid");
    client.release();
    await getTestPool().query("SELECT pg_terminate_backend($1)", [rows[0]!.pid]);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const result = await pool.query("SELECT 1 AS ok");
    expect(result.rows[0].ok).toBe(1);
    await pool.end();
  });
});
