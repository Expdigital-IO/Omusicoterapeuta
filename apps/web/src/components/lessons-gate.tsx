import { redirect } from "next/navigation";
import { LESSONS } from "@/lib/features";

/** Paginas que so existem com as aulas online ligadas (src/lib/features.ts). Links antigos caem na pagina principal. */
export function LessonsGate({ children }: { children: React.ReactNode }) {
  if (!LESSONS) redirect("/");
  return children;
}
