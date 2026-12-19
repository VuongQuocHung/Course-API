import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { getTestPool, resetTestDatabase } from "./helpers/test-database.js";

const app = createApp({ pool: getTestPool(), tuitionPerCredit: 500000 });
const semester = "2026-1";

describe("student endpoints", () => {
  beforeEach(resetTestDatabase);
  afterAll(() => getTestPool().end());

  it("lists enrollments of a student", async () => {
    const response = await request(app).get("/students/2/enrollments").query({ semester });
    expect(response.status).toBe(200);
    expect(response.body.data.enrollments).toHaveLength(1);
    expect(response.body.data.enrollments[0].courseCode).toBe("INT1319");
    expect(response.body.data.totalCredits).toBe(4);
  });

  it("returns zero credits for student without enrollments", async () => {
    const response = await request(app).get("/students/1/enrollments").query({ semester });
    expect(response.status).toBe(200);
    expect(response.body.data.enrollments).toEqual([]);
    expect(response.body.data.totalCredits).toBe(0);
  });

  it("computes tuition from credits", async () => {
    const paying = await request(app).get("/students/2/tuition").query({ semester });
    expect(paying.status).toBe(200);
    expect(paying.body.data.amount).toBe(2000000);
    expect(paying.body.data.pricePerCredit).toBe(500000);
    expect(typeof paying.body.data.totalCredits).toBe("number");
    const free = await request(app).get("/students/1/tuition").query({ semester });
    expect(free.body.data.amount).toBe(0);
  });

  it("returns 404 for unknown student", async () => {
    const response = await request(app).get("/students/999/tuition").query({ semester });
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("STUDENT_NOT_FOUND");
  });

  it("rejects non-positive or non-numeric id", async () => {
    for (const id of ["abc", "-1"]) {
      const response = await request(app).get(`/students/${id}/enrollments`).query({ semester });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("rejects missing semester", async () => {
    const response = await request(app).get("/students/1/tuition");
    expect(response.status).toBe(400);
  });
});
