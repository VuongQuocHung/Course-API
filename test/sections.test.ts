import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { getTestPool, resetTestDatabase } from "./helpers/test-database.js";

const app = createApp({ pool: getTestPool(), tuitionPerCredit: 500000 });

describe("GET /sections", () => {
  beforeEach(resetTestDatabase);
  afterAll(() => getTestPool().end());

  it("lists sections of a semester with seat counts", async () => {
    const response = await request(app).get("/sections").query({ semester: "2026-1" });
    expect(response.status).toBe(200);
    const sections = response.body.data;
    expect(sections.map((section: { sectionCode: string }) => section.sectionCode)).toEqual([
      "INT1306-01",
      "INT1319-01",
      "INT1340-01",
      "INT1340-02",
    ]);
    const web = sections.find((section: { sectionCode: string }) => section.sectionCode === "INT1319-01");
    expect(web.enrolledCount).toBe(1);
    expect(web.remainingSeats).toBe(39);
    expect(typeof web.enrolledCount).toBe("number");
    expect(sections.find((s: { sectionCode: string }) => s.sectionCode === "INT1340-01").enrolledCount).toBe(0);
  });

  it("filters by course code", async () => {
    const response = await request(app).get("/sections").query({ semester: "2026-1", courseCode: "INT1340" });
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
  });

  it("returns empty list for semester without sections", async () => {
    const response = await request(app).get("/sections").query({ semester: "2030-1" });
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  it("rejects invalid or missing semester", async () => {
    const invalid = await request(app).get("/sections").query({ semester: "abc" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
    const missing = await request(app).get("/sections");
    expect(missing.status).toBe(400);
  });
});
