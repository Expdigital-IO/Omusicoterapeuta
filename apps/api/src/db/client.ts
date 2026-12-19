import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import postgres from "postgres";
import * as schema from "./schema.js";

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

export function createDb(url: string): { db: DB; close: () => Promise<void> } {
  const client = postgres(url, { max: 10 });
  const db = drizzlePg(client, { schema }) as unknown as DB;
  return { db, close: () => client.end() };
}

export { schema };
