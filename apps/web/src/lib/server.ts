import type { Plan } from "./api";
import type { PublicProduct } from "./products";

const API = process.env.API_INTERNAL_URL ?? "http://localhost:3333";

export async function getPlans(): Promise<Plan[]> {
  if (process.env.NEXT_PUBLIC_DEMO === "1") return (await import("./demo")).demoPlans() as Plan[];
  try {
    const r = await fetch(`${API}/api/plans`, { next: { revalidate: 60 } });
    if (!r.ok) return [];
    return (await r.json()).plans;
  } catch {
    return [];
  }
}

export async function getProducts(): Promise<PublicProduct[]> {
  if (process.env.NEXT_PUBLIC_DEMO === "1") return (await import("./demo")).demoProducts();
  try {
    const r = await fetch(`${API}/api/products`, { next: { revalidate: 60 } });
    if (!r.ok) return [];
    return (await r.json()).products;
  } catch {
    return [];
  }
}
