import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-20 text-center">
      <p className="text-5xl font-extrabold text-accent">404</p>
      <h1 className="text-lg font-semibold">Sayfa bulunamadı</h1>
      <p className="max-w-sm text-sm text-muted">Aradığın sayfa yok ya da bu loncanın üyesi değilsin.</p>
      <ButtonLink href="/loncalar" variant="secondary">
        Loncalarıma dön
      </ButtonLink>
    </main>
  );
}
