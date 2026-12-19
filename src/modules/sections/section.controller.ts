import type { RequestHandler } from "express";
import Joi from "joi";
import type pg from "pg";
import { semesterSchema } from "../../shared/common.schema.js";
import { parseInput } from "../../shared/parse-input.js";
import { listSections } from "./section.query.js";

const listSectionsQuerySchema = Joi.object<{ semester: string; courseCode?: string }>({
  semester: semesterSchema,
  courseCode: Joi.string().max(20),
});

export function createListSectionsHandler(pool: pg.Pool): RequestHandler {
  return async (req, res) => {
    const filter = parseInput(listSectionsQuerySchema, req.query);
    res.json({ data: await listSections(pool, filter) });
  };
}
