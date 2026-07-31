import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __chalkPgPool: Pool | undefined;
}

function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!global.__chalkPgPool) {
    global.__chalkPgPool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return global.__chalkPgPool;
}

export const db = drizzle(getPool());
