import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { getTestPool, resetTestDatabase } from "./helpers/test-database.js";

const app = createApp({ pool: getTestPool(), tuitionPerCredit: 500000 });
const semester = "2026-1";

describe("reports", () => {
  beforeEach(resetTestDatabase);
  afterAll(() => getTestPool().end());

  async function fillSmallMondaySection() {
    await request(app).post("/enrollments").send({ studentId: 1, sectionId: 1 });
    await request(app).post("/enrollments").send({ studentId: 2, sectionId: 1 });
  }

  it("reports fill percent per section", async () => {
    await fillSmallMondaySection();
    const response = await request(app).get("/reports/section-fill").query({ semester });
    expect(response.status).toBe(200);
    const rows = response.body.data;
    expect(rows[0].sectionCode).toBe("INT1340-01");
    expect(rows[0].fillPercent).toBe(100);
    expect(typeof rows[0].fillPercent).toBe("number");
    const web = rows.find((row: { sectionCode: string }) => row.sectionCode === "INT1319-01");
    expect(web.fillPercent).toBe(2.5);
  });

  it("filters by minimum fill percent with HAVING", async () => {
    await fillSmallMondaySection();
    const response = await request(app).get("/reports/section-fill").query({ semester, minFillPercent: 50 });
    expect(response.body.data.map((row: { sectionCode: string }) => row.sectionCode)).toEqual(["INT1340-01"]);
  });

  it("summarizes credits per faculty including faculties without enrollments", async () => {
    const response = await request(app).get("/reports/faculty-summary").query({ semester });
    expect(response.status).toBe(200);
    const rows = response.body.data;
    expect(rows.map((row: { facultyCode: string }) => row.facultyCode)).toEqual(["ATTT", "CNTT", "DTVT"]);
    const cntt = rows.find((row: { facultyCode: string }) => row.facultyCode === "CNTT");
    expect(cntt).toMatchObject({ registeredStudents: 1, enrollmentCount: 1, totalCredits: 4, tuitionAmount: 2000000 });
    for (const code of ["ATTT", "DTVT"]) {
      const row = rows.find((r: { facultyCode: string }) => r.facultyCode === code);
      expect(row).toMatchObject({ registeredStudents: 0, enrollmentCount: 0, totalCredits: 0, tuitionAmount: 0 });
    }
  });

  it("returns zeros for an empty semester", async () => {
    const response = await request(app).get("/reports/faculty-summary").query({ semester: "2030-1" });
    expect(response.body.data).toHaveLength(3);
    expect(response.body.data.every((row: { totalCredits: number }) => row.totalCredits === 0)).toBe(true);
  });

  it("rejects minFillPercent above 100", async () => {
    const response = await request(app).get("/reports/section-fill").query({ semester, minFillPercent: 101 });
    expect(response.status).toBe(400);
  });
});
