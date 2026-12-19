import "dotenv/config";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createPool } from "./db/pool.js";

const env = loadEnv();
const pool = createPool(env.databaseUrl);
createApp({ pool, tuitionPerCredit: env.tuitionPerCredit }).listen(env.port, () => {
  console.log(`Listening on :${env.port}`);
});
