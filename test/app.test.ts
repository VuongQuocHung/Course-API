import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import { getTestPool } from "./helpers/test-database.js";

const app = createApp({ pool: getTestPool(), tuitionPerCredit: 500000 });

describe("app skeleton", () => {
  afterAll(() => getTestPool().end());

  it("answers the health check", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("ok");
  });

  it("returns 404 JSON for unknown routes", async () => {
    const response = await request(app).get("/nope");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 400 INVALID_JSON for a malformed body", async () => {
    const response = await request(app)
      .post("/health")
      .set("Content-Type", "application/json")
      .send("{bad");
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_JSON");
  });

  it("fails fast when DATABASE_URL is missing", () => {
    expect(() => loadEnv({})).toThrow();
  });

  it("applies defaults for port and tuition", () => {
    const env = loadEnv({ DATABASE_URL: "postgres://x" });
    expect(env.port).toBe(3000);
    expect(env.tuitionPerCredit).toBe(500000);
  });
});
