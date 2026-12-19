import Joi from "joi";

export const idParamSchema = Joi.object<{ id: number }>({
  id: Joi.number().integer().positive().required(),
});

export const semesterSchema = Joi.string().pattern(/^\d{4}-[1-3]$/).required();
