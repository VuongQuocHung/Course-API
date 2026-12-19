import pg from "pg";

export function createPool(connectionString: string): pg.Pool {
  const pool = new pg.Pool({ connectionString });
  // An idle connection can be dropped (database restart, network blip). Without a listener Node treats the
  // pool's 'error' event as fatal; with one, the pool just discards that client and opens a new one later.
  pool.on("error", (error) => {
    console.error("Idle database client error:", error.message);
  });
  return pool;
}
