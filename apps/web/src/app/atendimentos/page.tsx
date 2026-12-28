import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { LeadForm } from "@/components/lead-form";
import { ProductList } from "@/components/product-list";
import { ServiceIcon } from "@/components/service-icon";
import { whatsappLink } from "@/components/whatsapp";
import { SERVICE_PHOTOS, type Photo } from "@/lib/photos";
import type { PublicProduct } from "@/lib/products";
import { getProducts } from "@/lib/server";
import { CHOIR_AT_WORK, SERVICES, type Service } from "@/lib/services";

export const metadata = {
  title: "Atendimentos em musicoterapia",
  description: "Musicoterapia domiciliar, iniciação musical, coro terapêutico para empresas, supervisão e consultoria com Guilherme Camargo.",
};

const people = SERVICES.filter((s) => s.group === "pessoas");
const choir = SERVICES.find((s) => s.key === "coro-terapeutico")!;
const professional = SERVICES.filter((s) => s.group === "instituicoes" && s.key !== "coro-terapeutico");

export default async function ServicesPage() {
  // Em producao os produtos vem do banco a cada visita; no link de demonstracao a pagina e estatica.
  if (process.env.NEXT_PUBLIC_DEMO !== "1") await connection();
  const products = await getProducts();
  const wa = whatsappLink("Olá, Guilherme! Vim pelo site e quero saber sobre os atendimentos.");

  return (
    <>
      <section className="relative pt-10 pb-16 sm:pt-16">
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden">
          <div className="absolute -top-40 left-1/3 h-[34rem] w-[34rem] rounded-full bg-sage/10 blur-[120px]" />
        </div>
        <div className="anim-fadeup max-w-3xl">
          <h1 className="font-display text-4xl leading-[1.08] tracking-tight sm:text-6xl">Atendimentos com Guilherme Camargo</h1>
          <p className="mt-6 max-w-2xl text-lg text-ink/70">
            Musicoterapia, ensino de música e trabalho com grupos, para pessoas, famílias, empresas e instituições.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#contato" className="btn-primary">Pedir atendimento</a>
            <a href="#empresas" className="btn-ghost">Para empresas e instituições</a>
          </div>
        </div>
      </section>

      <section id="pessoas" className="scroll-mt-10 border-t border-ink/10 pt-16">
        <h2 className="font-display text-3xl sm:text-4xl">Para você e sua família</h2>
        <div className="mt-12 space-y-20 sm:space-y-28">
          {people.map((s, i) => (
            <ServiceRow key={s.key} service={s} products={products} flip={i % 2 === 1} />
          ))}
        </div>
      </section>

      <section id="empresas" className="mt-24 scroll-mt-10 border-t border-ink/10 pt-16 sm:mt-32">
        <h2 className="font-display text-3xl sm:text-4xl">Para empresas, instituições e profissionais</h2>
        <div className="mt-12"><ServiceRow service={choir} products={products} flip /></div>
        <div className="reveal mt-14">
          <h3 className="text-xl font-medium">O que o coro terapêutico leva para a sua equipe</h3>
          <ul className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {CHOIR_AT_WORK.map((b) => (
              <li key={b.t} className="border-l border-sage/40 pl-4">
                <p className="font-medium">{b.t}</p>
                <p className="mt-1 text-sm text-ink/65">{b.d}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-20 grid gap-6 lg:grid-cols-2">
          {professional.map((s) => (
            <article key={s.key} id={s.key} className="reveal flex scroll-mt-10 flex-col rounded-[2rem] border border-ink/10 p-6 sm:p-8">
              {SERVICE_PHOTOS[s.key] && <Visual photo={SERVICE_PHOTOS[s.key]!} className="mb-7 aspect-[16/9]" />}
              <ServiceText service={s} />
              <div className="mt-auto pt-8"><ProductList service={s.key} initial={products} /></div>
            </article>
          ))}
        </div>
      </section>

      <section id="contato" className="mt-24 scroll-mt-10 border-t border-ink/10 py-20 sm:mt-32">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl">Conte o que você procura</h2>
            <p className="mt-4 max-w-md text-ink/70">Preencha o pedido e o Guilherme responde pelo WhatsApp para entender o seu caso e indicar o melhor formato.</p>
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-ghost mt-6">Prefiro chamar no WhatsApp</a>}
            <p className="mt-8 max-w-md border-l border-clay/50 pl-4 text-sm text-ink/65">A musicoterapia soma ao acompanhamento médico e psicológico. Ela não substitui consultas nem tratamentos em andamento.</p>
          </div>
          <Suspense fallback={<div className="card min-h-80" />}>
            <LeadForm products={products} />
          </Suspense>
        </div>
      </section>
    </>
  );
}

function ServiceRow({ service: s, products, flip }: { service: Service; products: PublicProduct[]; flip: boolean }) {
  const photo = SERVICE_PHOTOS[s.key];
  const list = <ProductList service={s.key} initial={products} />;
  return (
    <article id={s.key} className={`reveal grid scroll-mt-10 gap-8 lg:grid-cols-2 lg:gap-16 ${photo ? "items-center" : ""}`}>
      {photo && <Visual photo={photo} className={`aspect-[4/5] sm:aspect-[4/3] lg:aspect-[4/5] ${flip ? "lg:order-2" : ""}`} />}
      <div>
        <ServiceText service={s} />
        {photo && <div className="mt-8">{list}</div>}
      </div>
      {!photo && <div className="lg:self-center">{list}</div>}
    </article>
  );
}

function ServiceText({ service: s }: { service: Service }) {
  return (
    <>
      <div className="flex items-center gap-4">
        <span className="grid h-14 w-14 flex-none place-items-center rounded-2xl border border-sage/25 bg-gradient-to-br from-sage/15 to-transparent text-sage"><ServiceIcon name={s.key} /></span>
        <div>
          <h3 className="font-display text-2xl leading-tight sm:text-3xl">{s.title}</h3>
          <p className="mt-1 text-sm text-sage">{s.tag}</p>
        </div>
      </div>
      <div className="mt-6 max-w-prose space-y-3 text-ink/70">{s.text.map((t) => <p key={t}>{t}</p>)}</div>
      {s.highlight && <p className="mt-5 font-display text-xl text-ink">{s.highlight}</p>}
    </>
  );
}

function Visual({ photo, className }: { photo: Photo; className: string }) {
  return (
    <div className={`relative overflow-hidden rounded-[2rem] border border-ink/10 ${className}`}>
      <Image src={photo.src} alt={photo.alt} placeholder="blur" fill sizes="(min-width: 1024px) 530px, 95vw" className="object-cover" style={{ objectPosition: photo.position ?? "50% 25%" }} />
    </div>
  );
}
