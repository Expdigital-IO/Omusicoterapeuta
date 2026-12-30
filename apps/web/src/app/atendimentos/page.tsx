import { connection } from "next/server";
import { Suspense } from "react";
import { ServicePicker, ServicePickerFromUrl } from "@/components/service-picker";
import { SoundWave } from "@/components/sound-wave";
import { getProducts } from "@/lib/server";
import { SERVICES } from "@/lib/services";

export const metadata = {
  title: "Atendimentos em musicoterapia",
  description: "Contrate online musicoterapia, iniciação musical e supervisão com Guilherme Camargo, por Pix. Coro terapêutico e consultoria para empresas.",
};

export default async function ServicesPage() {
  // Em producao os produtos vem do banco a cada visita; no link de demonstracao a pagina e estatica.
  if (process.env.NEXT_PUBLIC_DEMO !== "1") await connection();
  const products = await getProducts();
  return (
    <section className="relative -mt-24 flex min-h-[100svh] flex-col pt-32 pb-32 sm:pt-36">
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden [mask-image:linear-gradient(to_bottom,#000_72%,transparent)]">
        <div className="absolute -top-40 left-1/2 h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-mint/45 blur-[120px]" />
        <div className="absolute -right-40 bottom-0 h-[30rem] w-[30rem] rounded-full bg-peach blur-[120px]" />
        <SoundWave className="absolute inset-x-0 bottom-0 mx-auto h-28 max-w-6xl px-5 opacity-25" />
      </div>
      <Suspense fallback={<ServicePicker products={products} service={SERVICES[0].key} />}>
        <ServicePickerFromUrl products={products} />
      </Suspense>
    </section>
  );
}
