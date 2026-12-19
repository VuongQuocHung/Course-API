import type pg from "pg";
import { HttpError } from "../../shared/http-error.js";
import { sumStudentCredits } from "../students/student.query.js";
import type { CreateEnrollmentInput } from "./enrollment.schema.js";

export const MAX_CREDITS_PER_SEMESTER = 24;

export type EnrollmentRecord = { id: number; studentId: number; sectionId: number; createdAt: string };

type SectionRow = {
  course_id: number;
  semester: string;
  capacity: number;
  day_of_week: number;
  start_period: number;
  end_period: number;
  credits: number;
};

const UNIQUE_VIOLATION = "23505";

// All checks and the INSERT run in one transaction. Locks are always taken student first, then section,
// so two transactions can never wait on each other in a cycle (deadlock).
export async function registerSection(pool: pg.Pool, input: CreateEnrollmentInput): Promise<EnrollmentRecord> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Lock the student so two requests from the same student are checked one after another.
    const student = await client.query("SELECT id FROM students WHERE id = $1 FOR UPDATE", [input.studentId]);
    if (student.rowCount === 0) throw new HttpError(404, "STUDENT_NOT_FOUND", "Student not found");

    // Lock the section so concurrent registrations for the same section queue up and see an accurate count.
    const sectionResult = await client.query<SectionRow>(
      `SELECT s.course_id, s.semester, s.capacity, s.day_of_week, s.start_period, s.end_period, c.credits
       FROM sections s JOIN courses c ON c.id = s.course_id
       WHERE s.id = $1
       FOR UPDATE OF s`,
      [input.sectionId],
    );
    const section = sectionResult.rows[0];
    if (!section) throw new HttpError(404, "SECTION_NOT_FOUND", "Section not found");

    const seats = await client.query<{ taken: number }>(
      "SELECT COUNT(*)::int AS taken FROM enrollments WHERE section_id = $1",
      [input.sectionId],
    );
    if ((seats.rows[0]?.taken ?? 0) >= section.capacity) {
      throw new HttpError(409, "SECTION_FULL", "Section is full");
    }

    const sameCourse = await client.query(
      `SELECT 1 FROM enrollments e JOIN sections s ON s.id = e.section_id
       WHERE e.student_id = $1 AND s.semester = $2 AND s.course_id = $3`,
      [input.studentId, section.semester, section.course_id],
    );
    if (sameCourse.rowCount) {
      throw new HttpError(409, "COURSE_ALREADY_REGISTERED", "Student already registered this course in the semester");
    }

    // Two periods ranges [a1,a2] and [b1,b2] overlap exactly when a1 <= b2 AND a2 >= b1.
    const conflict = await client.query<{ section_code: string }>(
      `SELECT s.section_code FROM enrollments e JOIN sections s ON s.id = e.section_id
       WHERE e.student_id = $1 AND s.semester = $2 AND s.day_of_week = $3
         AND s.start_period <= $5 AND s.end_period >= $4`,
      [input.studentId, section.semester, section.day_of_week, section.start_period, section.end_period],
    );
    if (conflict.rows[0]) {
      throw new HttpError(409, "SCHEDULE_CONFLICT", `Schedule conflicts with ${conflict.rows[0].section_code}`);
    }

    const currentCredits = await sumStudentCredits(client, input.studentId, section.semester);
    if (currentCredits + section.credits > MAX_CREDITS_PER_SEMESTER) {
      throw new HttpError(409, "CREDIT_LIMIT_EXCEEDED", `Credit limit of ${MAX_CREDITS_PER_SEMESTER} exceeded`);
    }

    const inserted = await client.query<{ id: number; created_at: Date }>(
      "INSERT INTO enrollments (student_id, section_id) VALUES ($1, $2) RETURNING id, created_at",
      [input.studentId, input.sectionId],
    );
    await client.query("COMMIT");
    const row = inserted.rows[0]!;
    return {
      id: row.id,
      studentId: input.studentId,
      sectionId: input.sectionId,
      createdAt: row.created_at.toISOString(),
    };
  } catch (error) {
    await client.query("ROLLBACK");
    // The UNIQUE (student_id, section_id) constraint is the last line of defence against duplicates.
    if ((error as { code?: string }).code === UNIQUE_VIOLATION) {
      throw new HttpError(409, "ALREADY_ENROLLED", "Student already enrolled in this section");
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function dropEnrollment(pool: pg.Pool, enrollmentId: number): Promise<void> {
  const result = await pool.query("DELETE FROM enrollments WHERE id = $1", [enrollmentId]);
  if (result.rowCount === 0) throw new HttpError(404, "ENROLLMENT_NOT_FOUND", "Enrollment not found");
}
