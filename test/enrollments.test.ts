import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { FIXTURE } from "./helpers/fixture.js";
import { getTestPool, resetTestDatabase } from "./helpers/test-database.js";

const app = createApp({ pool: getTestPool(), tuitionPerCredit: 500000 });
const { studentIds, sectionIds, semester } = FIXTURE;

function register(studentId: number, sectionId: number) {
  return request(app).post("/enrollments").send({ studentId, sectionId });
}

describe("enrollments", () => {
  beforeEach(resetTestDatabase);
  afterAll(() => getTestPool().end());

  it("registers a section", async () => {
    const response = await register(studentIds.first, sectionIds.wednesday);
    expect(response.status).toBe(201);
    expect(typeof response.body.data.id).toBe("number");
    const sections = await request(app).get("/sections").query({ semester, courseCode: "INT1319" });
    expect(sections.body.data[0].enrolledCount).toBe(2);
  });

  it("rejects when section is full", async () => {
    expect((await register(studentIds.first, sectionIds.smallMonday)).status).toBe(201);
    expect((await register(studentIds.second, sectionIds.smallMonday)).status).toBe(201);
    const response = await register(studentIds.third, sectionIds.smallMonday);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SECTION_FULL");
  });

  it("rejects the same course in another section", async () => {
    await register(studentIds.first, sectionIds.smallMonday);
    const response = await register(studentIds.first, sectionIds.sameCourseTuesday);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("COURSE_ALREADY_REGISTERED");
  });

  it("rejects a schedule conflict", async () => {
    await register(studentIds.first, sectionIds.smallMonday);
    const response = await register(studentIds.first, sectionIds.overlapMonday);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SCHEDULE_CONFLICT");
  });

  it("rejects exceeding 24 credits", async () => {
    const pool = getTestPool();
    for (let day = 5; day <= 8; day++) {
      await pool.query(`INSERT INTO courses (id, code, name, credits, faculty_id) VALUES ($1, $2, 'Big', 6, 1)`, [
        100 + day,
        `BIG${day}`,
      ]);
      await pool.query(
        `INSERT INTO sections (id, course_id, semester, section_code, capacity, day_of_week, start_period, end_period)
         VALUES ($1, $2, '2026-1', $3, 40, $4, 1, 3)`,
        [100 + day, 100 + day, `BIG${day}-01`, day],
      );
      expect((await register(studentIds.first, 100 + day)).status).toBe(201);
    }
    const response = await register(studentIds.first, sectionIds.sameCourseTuesday);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CREDIT_LIMIT_EXCEEDED");
  });

  it("returns 404 for unknown student or section", async () => {
    expect((await register(999, sectionIds.wednesday)).body.error.code).toBe("STUDENT_NOT_FOUND");
    const unknownSection = await register(studentIds.first, 999);
    expect(unknownSection.status).toBe(404);
    expect(unknownSection.body.error.code).toBe("SECTION_NOT_FOUND");
  });

  it("returns 400 for missing or invalid body", async () => {
    for (const body of [{}, { studentId: "x", sectionId: 1 }]) {
      const response = await request(app).post("/enrollments").send(body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("fills a section exactly to capacity under concurrent requests", async () => {
    const pool = getTestPool();
    await pool.query(
      `INSERT INTO students (student_code, full_name, email, faculty_id)
       SELECT 'LOAD' || n, 'Load ' || n, 'load' || n || '@example.com', 1 FROM generate_series(1, 50) n`,
    );
    const section = await pool.query<{ id: number }>(
      `INSERT INTO sections (course_id, semester, section_code, capacity, day_of_week, start_period, end_period)
       VALUES (3, '2026-1', 'INT1319-LOAD', 10, 7, 1, 3) RETURNING id`,
    );
    const students = await pool.query<{ id: number }>(`SELECT id FROM students WHERE student_code LIKE 'LOAD%'`);
    const responses = await Promise.all(students.rows.map((student) => register(student.id, section.rows[0]!.id)));
    expect(responses.filter((response) => response.status === 201)).toHaveLength(10);
    const rejected = responses.filter((response) => response.status === 409);
    expect(rejected).toHaveLength(40);
    expect(rejected.every((response) => response.body.error.code === "SECTION_FULL")).toBe(true);
    const count = await pool.query(`SELECT COUNT(*)::int AS n FROM enrollments WHERE section_id = $1`, [
      section.rows[0]!.id,
    ]);
    expect(count.rows[0].n).toBe(10);
  });

  it("prevents one student registering two overlapping sections concurrently", async () => {
    const responses = await Promise.all([
      register(studentIds.first, sectionIds.smallMonday),
      register(studentIds.first, sectionIds.overlapMonday),
    ]);
    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409]);
    const conflict = responses.find((response) => response.status === 409)!;
    expect(conflict.body.error.code).toBe("SCHEDULE_CONFLICT");
  });

  it("drops an enrollment and frees the seat", async () => {
    const first = await register(studentIds.first, sectionIds.smallMonday);
    await register(studentIds.second, sectionIds.smallMonday);
    expect((await register(studentIds.third, sectionIds.smallMonday)).status).toBe(409);
    expect((await request(app).delete(`/enrollments/${first.body.data.id}`)).status).toBe(204);
    expect((await register(studentIds.third, sectionIds.smallMonday)).status).toBe(201);
    const missing = await request(app).delete("/enrollments/9999");
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("ENROLLMENT_NOT_FOUND");
  });
});
