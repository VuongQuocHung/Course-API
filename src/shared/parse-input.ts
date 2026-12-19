import type Joi from "joi";
import { HttpError } from "./http-error.js";

// Whitelists and converts untrusted input (query, params, body) before it gets near SQL.
export function parseInput<T>(schema: Joi.Schema<T>, value: unknown): T {
  const { error, value: parsed } = schema.validate(value, {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });
  if (error) {
    throw new HttpError(400, "VALIDATION_ERROR", error.details.map((detail) => detail.message).join("; "));
  }
  return parsed as T;
}
