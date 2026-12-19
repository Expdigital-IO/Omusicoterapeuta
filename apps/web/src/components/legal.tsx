export function Legal({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl py-12 text-ink/80 [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-ink [&_li]:mb-2 [&_p]:mb-4 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6">
      <h1 className="font-display text-4xl text-ink">{title}</h1>
      <p className="mt-2 text-sm text-ink/45">Última atualização: {updated}</p>
      <p className="mt-6 rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-200">Modelo inicial. Revisar com um advogado e completar os dados da empresa (razão social, CNPJ, endereço) antes de publicar.</p>
      <div className="mt-8 leading-relaxed">{children}</div>
    </article>
  );
}
