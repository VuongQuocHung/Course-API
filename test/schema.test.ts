import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getTestPool, resetTestDatabase } from "./helpers/test-database.js";

async function sqlErrorCode(sql: string): Promise<string | undefined> {
  try {
    await getTestPool().query(sql);
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

describe("schema constraints", () => {
  beforeEach(resetTestDatabase);
  afterAll(() => getTestPool().end());

  it("rejects duplicate enrollment", async () => {
    expect(await sqlErrorCode("INSERT INTO enrollments (student_id, section_id) VALUES (2, 4)")).toBe("23505");
  });

  it("rejects enrollment of unknown student", async () => {
    expect(await sqlErrorCode("INSERT INTO enrollments (student_id, section_id) VALUES (999, 1)")).toBe("23503");
  });

  it("rejects course with zero credits", async () => {
    expect(
      await sqlErrorCode("INSERT INTO courses (code, name, credits, faculty_id) VALUES ('X1', 'X', 0, 1)"),
    ).toBe("23514");
  });

  it("rejects section whose end period is before start period", async () => {
    expect(
      await sqlErrorCode(
        "INSERT INTO sections (course_id, semester, section_code, capacity, day_of_week, start_period, end_period) VALUES (1, '2026-1', 'BAD', 10, 2, 5, 3)",
      ),
    ).toBe("23514");
  });
});
