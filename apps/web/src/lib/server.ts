import type { Plan } from "./api";

const API = process.env.API_INTERNAL_URL ?? "http://localhost:3333";

export async function getPlans(): Promise<Plan[]> {
  try {
    const r = await fetch(`${API}/api/plans`, { next: { revalidate: 60 } });
    if (!r.ok) return [];
    return (await r.json()).plans;
  } catch {
    return [];
  }
}
