import type pg from "pg";

type Queryable = pg.Pool | pg.PoolClient;

export type StudentSummary = { id: number; studentCode: string; fullName: string };

export type StudentEnrollment = {
  enrollmentId: number;
  sectionId: number;
  sectionCode: string;
  courseCode: string;
  courseName: string;
  credits: number;
  dayOfWeek: number;
  startPeriod: number;
  endPeriod: number;
};

export async function findStudentById(queryable: Queryable, id: number): Promise<StudentSummary | null> {
  const result = await queryable.query<StudentSummary>(
    `SELECT id, student_code AS "studentCode", full_name AS "fullName" FROM students WHERE id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function listStudentEnrollments(
  queryable: Queryable,
  studentId: number,
  semester: string,
): Promise<StudentEnrollment[]> {
  const result = await queryable.query<StudentEnrollment>(
    `SELECT e.id AS "enrollmentId", s.id AS "sectionId", s.section_code AS "sectionCode",
            c.code AS "courseCode", c.name AS "courseName", c.credits,
            s.day_of_week AS "dayOfWeek", s.start_period AS "startPeriod", s.end_period AS "endPeriod"
     FROM enrollments e
     JOIN sections s ON s.id = e.section_id
     JOIN courses c ON c.id = s.course_id
     WHERE e.student_id = $1 AND s.semester = $2
     ORDER BY s.day_of_week, s.start_period`,
    [studentId, semester],
  );
  return result.rows;
}

// COALESCE turns the NULL that SUM returns over zero rows into 0; ::int because pg returns bigint as string.
export async function sumStudentCredits(queryable: Queryable, studentId: number, semester: string): Promise<number> {
  const result = await queryable.query<{ total: number }>(
    `SELECT COALESCE(SUM(c.credits), 0)::int AS total
     FROM enrollments e
     JOIN sections s ON s.id = e.section_id
     JOIN courses c ON c.id = s.course_id
     WHERE e.student_id = $1 AND s.semester = $2`,
    [studentId, semester],
  );
  return result.rows[0]?.total ?? 0;
}
