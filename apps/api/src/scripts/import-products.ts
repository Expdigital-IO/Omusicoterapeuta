import { readFileSync } from "node:fs";
import { createDb } from "../db/client.js";
import { loadEnv } from "../env.js";
import { importPrices, seedProducts } from "../services/products.js";

/**
 * Preenche os valores dos atendimentos a partir de um JSON que fica FORA do repositorio (que e publico).
 * Uso: npm run products:import -- /caminho/honorarios.json
 * Formato: { "musicoterapia-individual": { "MONTHLY": 123.45 } } (valores em reais)
 * Nao muda o que aparece no site: isso se liga e desliga em /admin/produtos.
 */
const file = process.argv[2];
if (!file) throw new Error("Informe o arquivo: npm run products:import -- /caminho/honorarios.json");
const { db, close } = createDb(loadEnv().DATABASE_URL);
await seedProducts(db);
const n = await importPrices(db, JSON.parse(readFileSync(file, "utf8")));
console.log(`${n} valores atualizados`);
await close();
