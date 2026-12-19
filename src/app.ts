import express from "express";
import type pg from "pg";
import { errorHandler, notFoundHandler } from "./shared/error.middleware.js";

export type AppDeps = { pool: pg.Pool; tuitionPerCredit: number };

// App construction is separate from server startup so tests can use it via Supertest.
export function createApp(_deps: AppDeps): express.Express {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ data: { status: "ok" } });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
