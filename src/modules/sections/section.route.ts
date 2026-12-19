import { Router } from "express";
import type pg from "pg";
import { createListSectionsHandler } from "./section.controller.js";

export function createSectionRouter(pool: pg.Pool): Router {
  const router = Router();
  router.get("/", createListSectionsHandler(pool));
  return router;
}
