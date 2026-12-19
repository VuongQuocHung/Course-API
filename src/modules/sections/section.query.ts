import type pg from "pg";

export type SectionSummary = {
  id: number;
  sectionCode: string;
  courseCode: string;
  courseName: string;
  credits: number;
  capacity: number;
  enrolledCount: number;
  remainingSeats: number;
  dayOfWeek: number;
  startPeriod: number;
  endPeriod: number;
};

// LEFT JOIN keeps sections nobody enrolled in (count 0); COUNT(e.id) ignores the NULL row of an empty section,
// whereas COUNT(*) would report 1. GROUP BY s.id, c.id is valid because the other selected columns depend on those primary keys.
export async function listSections(
  pool: pg.Pool,
  filter: { semester: string; courseCode?: string },
): Promise<SectionSummary[]> {
  const result = await pool.query<SectionSummary>(
    `SELECT s.id, s.section_code AS "sectionCode", c.code AS "courseCode", c.name AS "courseName",
            c.credits, s.capacity, COUNT(e.id)::int AS "enrolledCount",
            (s.capacity - COUNT(e.id))::int AS "remainingSeats",
            s.day_of_week AS "dayOfWeek", s.start_period AS "startPeriod", s.end_period AS "endPeriod"
     FROM sections s
     JOIN courses c ON c.id = s.course_id
     LEFT JOIN enrollments e ON e.section_id = s.id
     WHERE s.semester = $1 AND ($2::text IS NULL OR c.code = $2)
     GROUP BY s.id, c.id
     ORDER BY c.code, s.section_code`,
    [filter.semester, filter.courseCode ?? null],
  );
  return result.rows;
}
