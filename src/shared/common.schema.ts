import Joi from "joi";

// Ids map to PostgreSQL INT columns; larger values would fail in the database with a 500 instead of a clean 400.
const POSTGRES_INT_MAX = 2147483647;
export const positiveIntIdSchema = Joi.number().integer().min(1).max(POSTGRES_INT_MAX);

export const idParamSchema = Joi.object<{ id: number }>({
  id: positiveIntIdSchema.required(),
});

export const semesterSchema = Joi.string().pattern(/^\d{4}-[1-3]$/).required();
