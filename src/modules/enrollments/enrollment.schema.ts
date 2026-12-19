import Joi from "joi";

export type CreateEnrollmentInput = { studentId: number; sectionId: number };

export const createEnrollmentSchema = Joi.object<CreateEnrollmentInput>({
  studentId: Joi.number().integer().positive().required(),
  sectionId: Joi.number().integer().positive().required(),
});
