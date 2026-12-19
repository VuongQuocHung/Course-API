import type pg from "pg";

export type SectionFillRow = {
  sectionCode: string;
  courseCode: string;
  capacity: number;
  enrolledCount: number;
  fillPercent: number;
};

export type FacultySummaryRow = {
  facultyCode: string;
  facultyName: string;
  registeredStudents: number;
  enrollmentCount: number;
  totalCredits: number;
};

// HAVING filters after grouping (it can see COUNT); WHERE filters rows before grouping.
export async function getSectionFillReport(
  pool: pg.Pool,
  filter: { semester: string; minFillPercent: number },
): Promise<SectionFillRow[]> {
  const result = await pool.query<SectionFillRow>(
    `SELECT s.section_code AS "sectionCode", c.code AS "courseCode", s.capacity,
            COUNT(e.id)::int AS "enrolledCount",
            ROUND(COUNT(e.id) * 100.0 / s.capacity, 1)::float8 AS "fillPercent"
     FROM sections s
     JOIN courses c ON c.id = s.course_id
     LEFT JOIN enrollments e ON e.section_id = s.id
     WHERE s.semester = $1
     GROUP BY s.id, c.id
     HAVING COUNT(e.id) * 100.0 / s.capacity >= $2
     ORDER BY "fillPercent" DESC, s.section_code`,
    [filter.semester, filter.minFillPercent],
  );
  return result.rows;
}

// The semester filter lives in the CTE, before the LEFT JOINs. Putting it in a WHERE after the joins would drop the
// NULL rows of faculties with no enrollments and silently turn the LEFT JOIN into an INNER JOIN.
export async function getFacultySummary(pool: pg.Pool, semester: string): Promise<FacultySummaryRow[]> {
  const result = await pool.query<FacultySummaryRow>(
    `WITH semester_enrollments AS (
       SELECT e.id, e.student_id, c.credits
       FROM enrollments e
       JOIN sections s ON s.id = e.section_id
       JOIN courses c ON c.id = s.course_id
       WHERE s.semester = $1
     )
     SELECT f.code AS "facultyCode", f.name AS "facultyName",
            COUNT(DISTINCT se.student_id)::int AS "registeredStudents",
            COUNT(se.id)::int AS "enrollmentCount",
            COALESCE(SUM(se.credits), 0)::int AS "totalCredits"
     FROM faculties f
     LEFT JOIN students st ON st.faculty_id = f.id
     LEFT JOIN semester_enrollments se ON se.student_id = st.id
     GROUP BY f.id
     ORDER BY f.code`,
    [semester],
  );
  return result.rows;
}
