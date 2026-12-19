import { Router } from "express";
import type { AppDeps } from "../../app.js";
import { createFacultySummaryHandler, createSectionFillHandler } from "./report.controller.js";

export function createReportRouter(deps: AppDeps): Router {
  const router = Router();
  router.get("/section-fill", createSectionFillHandler(deps.pool));
  router.get("/faculty-summary", createFacultySummaryHandler(deps.pool, deps.tuitionPerCredit));
  return router;
}
