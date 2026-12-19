import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { fileURLToPath } from "node:url";
import path from "node:path";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL ausente");
const here = path.dirname(fileURLToPath(import.meta.url));
// funciona tanto em src/ (tsx) quanto em dist/ (node)
const migrationsFolder = path.resolve(here, "../../drizzle");
const client = postgres(url, { max: 1 });
await migrate(drizzle(client), { migrationsFolder });
await client.end();
console.log("migracoes aplicadas");
