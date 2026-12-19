import type { RequestHandler } from "express";
import type pg from "pg";
import { idParamSchema } from "../../shared/common.schema.js";
import { parseInput } from "../../shared/parse-input.js";
import { createEnrollmentSchema } from "./enrollment.schema.js";
import { dropEnrollment, registerSection } from "./enrollment.service.js";

export function createRegisterHandler(pool: pg.Pool): RequestHandler {
  return async (req, res) => {
    const input = parseInput(createEnrollmentSchema, req.body);
    res.status(201).json({ data: await registerSection(pool, input) });
  };
}

export function createDropHandler(pool: pg.Pool): RequestHandler {
  return async (req, res) => {
    const { id } = parseInput(idParamSchema, req.params);
    await dropEnrollment(pool, id);
    res.status(204).end();
  };
}
