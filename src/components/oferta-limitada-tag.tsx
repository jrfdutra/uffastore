import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";
import type { Language } from "@/lib/shop-data";

/**
 * Etiqueta rosa com letras pretas para ofertas limitadas ao stock existente.
 * Usada no cartão do catálogo e na página de produto.
 */
export function OfertaLimitadaTag({
  language,
  className,
}: {
  language: Language;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex flex-col items-center border border-black/15 bg-oferta px-2.5 py-1 text-center text-black shadow-md",
        className,
      )}
    >
      <span className="font-display text-[11px] font-black uppercase leading-none tracking-widest">
        {tr(language, "OFERTA", "OFFER", "OFERTA")}
      </span>
      <span className="mt-1 text-[8px] font-bold uppercase leading-tight tracking-[0.12em]">
        {tr(
          language,
          "LIMITADO AO STOCK EXISTENTE",
          "LIMITED TO EXISTING STOCK",
          "LIMITADO AL STOCK EXISTENTE",
        )}
      </span>
    </span>
  );
}
