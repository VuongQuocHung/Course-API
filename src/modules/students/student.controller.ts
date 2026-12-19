import type { RequestHandler } from "express";
import Joi from "joi";
import type pg from "pg";
import { idParamSchema, semesterSchema } from "../../shared/common.schema.js";
import { HttpError } from "../../shared/http-error.js";
import { parseInput } from "../../shared/parse-input.js";
import { findStudentById, listStudentEnrollments, sumStudentCredits } from "./student.query.js";

const semesterQuerySchema = Joi.object<{ semester: string }>({ semester: semesterSchema });

async function loadStudent(pool: pg.Pool, id: number) {
  const student = await findStudentById(pool, id);
  if (!student) throw new HttpError(404, "STUDENT_NOT_FOUND", "Student not found");
  return student;
}

export function createListEnrollmentsHandler(pool: pg.Pool): RequestHandler {
  return async (req, res) => {
    const { id } = parseInput(idParamSchema, req.params);
    const { semester } = parseInput(semesterQuerySchema, req.query);
    const student = await loadStudent(pool, id);
    const enrollments = await listStudentEnrollments(pool, id, semester);
    const totalCredits = enrollments.reduce((sum, enrollment) => sum + enrollment.credits, 0);
    res.json({ data: { student, semester, totalCredits, enrollments } });
  };
}

export function createTuitionHandler(pool: pg.Pool, tuitionPerCredit: number): RequestHandler {
  return async (req, res) => {
    const { id } = parseInput(idParamSchema, req.params);
    const { semester } = parseInput(semesterQuerySchema, req.query);
    await loadStudent(pool, id);
    const totalCredits = await sumStudentCredits(pool, id, semester);
    res.json({
      data: {
        studentId: id,
        semester,
        totalCredits,
        pricePerCredit: tuitionPerCredit,
        amount: totalCredits * tuitionPerCredit,
      },
    });
  };
}
