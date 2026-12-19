import Link from "next/link";
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center text-center">
      <p className="font-display text-7xl text-sage">404</p>
      <h1 className="mt-4 font-display text-3xl">Essa página saiu do tom</h1>
      <p className="mt-2 text-ink/60">O endereço não existe ou mudou de lugar.</p>
      <Link href="/" className="btn-primary mt-8">Voltar ao início</Link>
    </div>
  );
}
