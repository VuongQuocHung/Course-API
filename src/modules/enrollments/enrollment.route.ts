import { Router } from "express";
import type pg from "pg";
import { createDropHandler, createRegisterHandler } from "./enrollment.controller.js";

export function createEnrollmentRouter(pool: pg.Pool): Router {
  const router = Router();
  router.post("/", createRegisterHandler(pool));
  router.delete("/:id", createDropHandler(pool));
  return router;
}
