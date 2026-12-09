import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ShoppingBag, Check, Heart, Snowflake } from "lucide-react";
import {
  categoryNames,
  getProductEffectiveStatus,
  isProductInCategory,
  money,
  type Product,
} from "@/lib/shop-data";
import { brandLabelFor } from "@/lib/brands";
import { useShop } from "@/lib/shop-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";
import { temOfertaLimitada } from "@/lib/ofertas";
import { OfertaLimitadaTag } from "@/components/oferta-limitada-tag";

export function ProductCard({ product }: { product: Product }) {
  const { language, wishlist, toggleWishlist } = useShop();

  const effectiveStatus = getProductEffectiveStatus(product);
  const isSoldOut = effectiveStatus === "soldout";
  const isComingSoon = effectiveStatus === "comingsoon";
  const isBlackFriday = isProductInCategory(product, "blackfriday");
  const isOfertaLimitada = temOfertaLimitada(product) && !isSoldOut;
  const mostraBlackFriday = isBlackFriday && !isSoldOut;
  const temBarraTopo = mostraBlackFriday || isOfertaLimitada;

  // A etiqueta de oferta fica logo abaixo da barra de Black Friday; os selos
  // e o favorito descem para não tapar nenhuma das duas barras.
  const posicaoSelos =
    mostraBlackFriday && isOfertaLimitada ? "top-[68px]" : temBarraTopo ? "top-10" : "top-2.5";
  const posicaoFavorito =
    mostraBlackFriday && isOfertaLimitada ? "top-[72px]" : temBarraTopo ? "top-11" : "top-2.5";
  const isWishlisted = wishlist.includes(product.id);

  // No catálogo, usamos a imagem principal por omissão.
  const cardImage = product.image;

  // No catálogo mostramos o preço base/mínimo do anúncio.
  const displayPrice = product.price;
  const displayOriginalPrice = product.originalPrice;
  const discountPercent =
    displayOriginalPrice && displayOriginalPrice > displayPrice
      ? Math.round(((displayOriginalPrice - displayPrice) / displayOriginalPrice) * 100)
      : 0;
  const hasDiscount = discountPercent > 0;
  const isSale = isProductInCategory(product, "promocoes") || hasDiscount;

  return (
    <article className="group relative flex flex-col border border-border bg-card p-3 transition duration-300 hover:border-primary/50 hover:shadow-md h-full">
      <div className="flex-1">
        <Link
          to="/produto/$productId"
          params={{ productId: product.id }}
          className="block overflow-hidden bg-product focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="relative aspect-[4/5] overflow-hidden">
            <img
              src={cardImage}
              alt={product.name}
              width={1664}
              height={2080}
              loading="lazy"
              className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.035] ${
                isSoldOut ? "grayscale-[0.25] opacity-90" : ""
              }`}
            />

            {temBarraTopo && (
              <div className="absolute inset-x-0 top-0 z-10 flex flex-col">
                {mostraBlackFriday && (
                  <span className="flex items-center justify-center gap-2 w-full border border-white/25 bg-black px-3 py-1 text-center font-display text-xs uppercase tracking-widest font-black text-white shadow-md sm:text-sm">
                    <Snowflake className="size-4 text-cyan-300" />
                    {tr(language, "CHRISTMAS DAY'S", "CHRISTMAS DAY'S", "CHRISTMAS DAY'S")}
                    <Snowflake className="size-4 text-cyan-300" />
                  </span>
                )}
                {isOfertaLimitada && (
                  <OfertaLimitadaTag
                    language={language}
                    className="w-full flex-row justify-center gap-x-2 rounded-none border-x-0 border-t-0 px-2 py-1 shadow-none"
                  />
                )}
              </div>
            )}

            <div
              className={cn(
                "absolute left-2.5 z-10 flex flex-col items-start gap-1.5",
                posicaoSelos,
              )}
            >
              {isSale && !isSoldOut && (
                <span className="bg-promo text-promo-foreground border-2 border-promo rounded-[4px] px-3 py-1 font-display text-xs sm:text-sm uppercase tracking-widest font-black shadow-md">
                  {tr(language, "PROMO", "PROMO", "PROMO")}
                </span>
              )}
              {isSoldOut && (
                <span className="bg-foreground/90 backdrop-blur-sm px-2 py-0.5 font-display text-[10px] uppercase tracking-wider text-background font-bold border border-background/20">
                  {tr(language, "ESGOTADO", "SOLD OUT", "AGOTADO")}
                </span>
              )}
              {isComingSoon && (
                <span className="bg-primary px-2 py-0.5 font-display text-[10px] uppercase tracking-wider text-primary-foreground font-bold">
                  {tr(language, "EM BREVE", "COMING SOON", "PRÓXIMAMENTE")}
                </span>
              )}
            </div>

            {isSoldOut && (
              <div className="absolute inset-0 bg-background/20 backdrop-blur-[1px] flex items-center justify-center pointer-events-none z-10">
                <span className="bg-background/95 text-foreground border border-border px-3.5 py-1.5 font-display text-xs uppercase tracking-[0.2em] font-bold shadow-lg">
                  {tr(language, "ESGOTADO", "SOLD OUT", "AGOTADO")}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                toggleWishlist(product.id);
              }}
              className={cn(
                "absolute right-2.5 z-20 grid size-10 place-items-center bg-background/85 backdrop-blur-sm text-foreground shadow-sm transition hover:scale-110 hover:bg-background active:scale-95",
                posicaoFavorito,
              )}
              aria-label={tr(
                language,
                "Adicionar aos favoritos",
                "Add to wishlist",
                "Añadir a favoritos",
              )}
            >
              <Heart
                className={`size-5 transition-colors ${
                  isWishlisted ? "fill-primary text-primary" : "text-foreground"
                }`}
              />
            </button>

            <span className="absolute bottom-2.5 right-2.5 grid size-8 place-items-center bg-background text-foreground opacity-0 transition group-hover:opacity-100">
              <ArrowUpRight className="size-4" />
            </span>
          </div>
        </Link>

        <div className="mt-3 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                {brandLabelFor(product, language) ?? categoryNames[product.category][language]}
              </p>
              <Link
                to="/produto/$productId"
                params={{ productId: product.id }}
                className="mt-0.5 block break-words font-bold text-foreground hover:text-primary leading-tight text-xs sm:text-sm line-clamp-2"
              >
                {product.name}
              </Link>
            </div>

            <div className="text-right shrink-0">
              {displayOriginalPrice && displayOriginalPrice > displayPrice ? (
                <div className="flex flex-col items-end">
                  <span className="text-[10px] font-medium text-muted-foreground line-through leading-none">
                    {money(displayOriginalPrice)}
                  </span>
                  <span className="mt-1 flex items-center gap-1">
                    {discountPercent > 0 && (
                      <span className="bg-black px-1 py-0.5 text-[9px] font-black uppercase tracking-wide text-white leading-none">
                        -{discountPercent}%
                      </span>
                    )}
                    <span className="text-sm sm:text-base font-bold text-foreground leading-none">
                      {money(displayPrice)}
                    </span>
                  </span>
                </div>
              ) : (
                <span className="font-bold text-foreground text-sm sm:text-base leading-none">
                  {money(displayPrice)}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-border">
        <Button
          asChild
          size="sm"
          className="w-full rounded-none h-10 text-[10px] sm:text-[11px] font-black uppercase tracking-widest bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-200 active:scale-[0.98] shadow-sm"
        >
          <Link to="/produto/$productId" params={{ productId: product.id }}>
            {tr(language, "Ver detalhes", "View details", "Ver detalles")}
          </Link>
        </Button>
      </div>
    </article>
  );
}
