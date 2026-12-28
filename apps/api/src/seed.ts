import bcrypt from "bcryptjs";
import { createDb } from "./db/client.js";
import { lessons, plans, users } from "./db/schema.js";
import { seedProducts } from "./services/products.js";

// PRECOS PROVISORIOS: confirmar com o Guilherme e ajustar em /admin ou aqui.
const { db, close } = createDb(process.env.DATABASE_URL ?? "postgres://omt:omt@localhost:5432/omt");

await db.insert(plans).values([
  {
    slug: "mensal", name: "Plano Mensal", interval: "MONTHLY", priceCents: 19700, sortOrder: 1,
    description: "Flexibilidade total. Cancele quando quiser.",
    features: ["Acesso a todas as aulas", "Novas aulas toda semana", "Materiais de apoio"],
  },
  {
    slug: "trimestral", name: "Plano Trimestral", interval: "QUARTERLY", priceCents: 53700, sortOrder: 2, highlighted: true,
    description: "O mais escolhido: 3 meses para criar rotina.",
    features: ["Tudo do mensal", "Economia de ~9%", "Encontro ao vivo mensal"],
  },
  {
    slug: "anual", name: "Plano Anual", interval: "ANNUAL", priceCents: 197000, sortOrder: 3,
    description: "Compromisso com sua jornada: 2 meses grátis.",
    features: ["Tudo do trimestral", "Economia de ~17%", "Sessão individual de boas-vindas"],
  },
]).onConflictDoNothing();

await db.insert(lessons).values([
  { slug: "boas-vindas", title: "Boas-vindas: o que é musicoterapia", module: "Comece aqui", sortOrder: 1, isFree: true, published: true,
    summary: "Uma conversa sobre como a música atua no corpo e nas emoções.", body: "Conteúdo de exemplo. Edite em /admin." },
  { slug: "respiracao-e-ritmo", title: "Respiração e ritmo", module: "Fundamentos", sortOrder: 1, published: true,
    summary: "Exercício guiado de regulação com pulsação.", body: "Conteúdo de exemplo." },
]).onConflictDoNothing();

await seedProducts(db);

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
if (email && password) {
  await db.insert(users).values({
    name: "Administrador", email: email.toLowerCase(), taxId: "00000000000", role: "ADMIN",
    passwordHash: await bcrypt.hash(password, 12),
  }).onConflictDoNothing();
  console.log("admin:", email);
}
await close();
console.log("seed ok");
