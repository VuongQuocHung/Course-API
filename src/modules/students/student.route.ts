import { Router } from "express";
import type { AppDeps } from "../../app.js";
import { createListEnrollmentsHandler, createTuitionHandler } from "./student.controller.js";

export function createStudentRouter(deps: AppDeps): Router {
  const router = Router();
  router.get("/:id/enrollments", createListEnrollmentsHandler(deps.pool));
  router.get("/:id/tuition", createTuitionHandler(deps.pool, deps.tuitionPerCredit));
  return router;
}
