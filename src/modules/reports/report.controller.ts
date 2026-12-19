import type { RequestHandler } from "express";
import Joi from "joi";
import type pg from "pg";
import { semesterSchema } from "../../shared/common.schema.js";
import { parseInput } from "../../shared/parse-input.js";
import { getFacultySummary, getSectionFillReport } from "./report.query.js";

const sectionFillQuerySchema = Joi.object<{ semester: string; minFillPercent: number }>({
  semester: semesterSchema,
  minFillPercent: Joi.number().min(0).max(100).default(0),
});
const facultySummaryQuerySchema = Joi.object<{ semester: string }>({ semester: semesterSchema });

export function createSectionFillHandler(pool: pg.Pool): RequestHandler {
  return async (req, res) => {
    const filter = parseInput(sectionFillQuerySchema, req.query);
    res.json({ data: await getSectionFillReport(pool, filter) });
  };
}

export function createFacultySummaryHandler(pool: pg.Pool, tuitionPerCredit: number): RequestHandler {
  return async (req, res) => {
    const { semester } = parseInput(facultySummaryQuerySchema, req.query);
    const rows = await getFacultySummary(pool, semester);
    res.json({ data: rows.map((row) => ({ ...row, tuitionAmount: row.totalCredits * tuitionPerCredit })) });
  };
}
