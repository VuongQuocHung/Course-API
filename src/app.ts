import express from "express";
import type pg from "pg";
import { createEnrollmentRouter } from "./modules/enrollments/enrollment.route.js";
import { createReportRouter } from "./modules/reports/report.route.js";
import { createSectionRouter } from "./modules/sections/section.route.js";
import { createStudentRouter } from "./modules/students/student.route.js";
import { errorHandler, notFoundHandler } from "./shared/error.middleware.js";

export type AppDeps = { pool: pg.Pool; tuitionPerCredit: number };

// App construction is separate from server startup so tests can use it via Supertest.
export function createApp(deps: AppDeps): express.Express {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ data: { status: "ok" } });
  });

  app.use("/sections", createSectionRouter(deps.pool));

  app.use("/students", createStudentRouter(deps));

  app.use("/enrollments", createEnrollmentRouter(deps.pool));

  app.use("/reports", createReportRouter(deps));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
