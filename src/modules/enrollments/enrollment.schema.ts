import Joi from "joi";
import { positiveIntIdSchema } from "../../shared/common.schema.js";

export type CreateEnrollmentInput = { studentId: number; sectionId: number };

// .required() on the object itself: Express 5 leaves req.body undefined when no JSON was parsed.
export const createEnrollmentSchema = Joi.object<CreateEnrollmentInput>({
  studentId: positiveIntIdSchema.required(),
  sectionId: positiveIntIdSchema.required(),
}).required();
