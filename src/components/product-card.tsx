import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ShoppingBag, Check, Heart } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";
import { imagemDaCor } from "@/lib/imagem-produto";
import { temOfertaLimitada } from "@/lib/ofertas";
import { OfertaLimitadaTag } from "@/components/oferta-limitada-tag";

export function ProductCard({ product }: { product: Product }) {
  const { language, addToCart, wishlist, toggleWishlist } = useShop();
  const [selectedSize, setSelectedSize] = useState<number | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | undefined>(undefined);
  const [added, setAdded] = useState(false);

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

  const colors = product.colors ?? [];
  const activeColor =
    selectedColor && colors.some((color) => color.slug === selectedColor)
      ? selectedColor
      : colors[0]?.slug;

  // O cartão não tem seletor de Cute Cord: usa a opção mais barata (normalmente "Sem").
  const cords = product.cords ?? [];
  const cordPrice = (slug: string) =>
    Math.min(
      ...product.sizes
        .filter((size) => size.cord === slug)
        .map((size) => size.price ?? product.price),
    );
  const cheapestCord = cords.length
    ? [...cords].sort((a, b) => cordPrice(a.slug) - cordPrice(b.slug))[0]?.slug
    : undefined;

  // A fotografia acompanha a cor escolhida (cada variante tem a sua imagem na Shopify).
  const cardImage = imagemDaCor(product, activeColor);

  // Só variantes reais da cor (e Cute Cord) ativa; sem opção, todas contam.
  const variants = product.sizes.filter(
    (size) =>
      (activeColor ? size.color === activeColor : true) &&
      (cheapestCord ? size.cord === cheapestCord : true),
  );
  const availableSizes = variants.filter((s) => s.stock > 0);
  const defaultSize = availableSizes[0]?.size ?? variants[0]?.size ?? null;
  const activeSize = selectedSize ?? defaultSize;
  const activeVariant = variants.find((size) => size.size === activeSize);

  // O preço acompanha a variante ativa (cor + tamanho). Sem isto, o cartão
  // mostrava o mínimo global do anúncio mesmo com outro tamanho selecionado
  // (ex.: GS a 129,99 € e Sénior a 139,99 € no mesmo modelo).
  const displayPrice = activeVariant?.price ?? product.price;
  const displayOriginalPrice = activeVariant ? activeVariant.compareAtPrice : product.originalPrice;
  const discountPercent =
    displayOriginalPrice && displayOriginalPrice > displayPrice
      ? Math.round(((displayOriginalPrice - displayPrice) / displayOriginalPrice) * 100)
      : 0;
  const hasDiscount = discountPercent > 0;
  const isSale = isProductInCategory(product, "promocoes") || hasDiscount;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isSoldOut || isComingSoon) return;
    if (!activeVariant || activeVariant.stock <= 0) return;

    addToCart(product.id, activeVariant.size, activeVariant.color, activeVariant.cord);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <article className="group relative flex flex-col justify-between border border-border bg-card p-3 transition duration-300 hover:border-primary/50 hover:shadow-md">
      <div>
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
                  <span className="block w-full border border-white/25 bg-black px-3 py-1 text-center font-display text-xs uppercase tracking-widest font-black text-white shadow-md sm:text-sm">
                    {tr(language, "BLACK FRIDAY", "BLACK FRIDAY", "BLACK FRIDAY")}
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

        <div className="mt-3 flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              {brandLabelFor(product, language) ?? categoryNames[product.category][language]}
            </p>
            <Link
              to="/produto/$productId"
              params={{ productId: product.id }}
              className="mt-0.5 block truncate font-bold text-foreground hover:text-primary"
            >
              {product.name}
            </Link>
          </div>

          <div className="text-right">
            {displayOriginalPrice && displayOriginalPrice !== displayPrice ? (
              <div className="flex flex-col items-end gap-0.5">
                <span className="text-[11px] font-medium text-muted-foreground line-through">
                  {money(displayOriginalPrice)}
                </span>
                <span className="flex items-center gap-1.5">
                  {discountPercent > 0 && (
                    <span className="bg-black px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">
                      -{discountPercent}%
                    </span>
                  )}
                  <span className="text-lg font-bold text-foreground">{money(displayPrice)}</span>
                </span>
              </div>
            ) : (
              <span className={`font-bold text-foreground ${isSale ? "text-lg" : ""}`}>
                {money(displayPrice)}
              </span>
            )}
          </div>
        </div>

        {variants.length > 0 && (
          <div className="mt-3 space-y-2">
            {colors.length > 1 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[10px] font-semibold uppercase text-muted-foreground">
                  {tr(language, "Cor", "Colour", "Color")}:
                </span>
                {colors.map((color) => (
                  <button
                    key={color.slug}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedColor(color.slug);
                      setSelectedSize(null);
                    }}
                    aria-pressed={color.slug === activeColor}
                    className={`h-6 border px-1.5 text-[10px] font-bold uppercase transition ${
                      color.slug === activeColor
                        ? "border-foreground bg-foreground text-background"
                        : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
                    }`}
                  >
                    {color.name}
                  </button>
                ))}
              </div>
            )}

            <Select
              value={activeSize ? String(activeSize) : undefined}
              onValueChange={(value) => setSelectedSize(Number(value))}
              disabled={isSoldOut || isComingSoon || availableSizes.length === 0}
            >
              <SelectTrigger
                className="h-8 rounded-none border-border px-2 text-left text-[11px] font-semibold uppercase"
                aria-label={tr(language, "Escolher tamanho", "Choose size", "Elegir talla")}
              >
                <SelectValue
                  placeholder={tr(language, "Escolher tamanho", "Choose size", "Elegir talla")}
                />
              </SelectTrigger>
              <SelectContent className="rounded-none">
                {availableSizes.map((sz, index) => (
                  <SelectItem
                    key={
                      sz.variantId ??
                      sz.sku ??
                      `${sz.color ?? "unica"}-${sz.cord ?? "cord"}-${sz.size}-${index}`
                    }
                    value={String(sz.size)}
                    className="rounded-none py-2 text-xs"
                  >
                    {sz.label ?? sz.size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="mt-3 pt-2 border-t border-border">
        <Button
          type="button"
          size="sm"
          onClick={handleAddToCart}
          disabled={isSoldOut || isComingSoon || availableSizes.length === 0}
          className={`w-full rounded-none h-10 sm:h-11 px-2 text-[11px] sm:text-xs font-bold uppercase transition-all duration-200 active:scale-[0.98] ${
            isSoldOut || isComingSoon
              ? "bg-muted text-muted-foreground cursor-not-allowed hover:bg-muted"
              : added
                ? "bg-green-600 text-white hover:bg-green-700"
                : "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
          }`}
        >
          {isSoldOut ? (
            <span className="truncate">{tr(language, "Esgotado", "Sold Out", "Agotado")}</span>
          ) : isComingSoon ? (
            <span className="truncate">
              {tr(language, "Em breve", "Coming soon", "Próximamente")}
            </span>
          ) : added ? (
            <span className="flex items-center justify-center gap-1.5 truncate">
              <Check className="size-3.5 sm:size-4 shrink-0" />
              <span>{tr(language, "Adicionado!", "Added!", "¡Añadido!")}</span>
            </span>
          ) : (
            <span className="flex items-center justify-center gap-1 sm:gap-1.5 truncate">
              <ShoppingBag className="size-3.5 shrink-0" />
              <span className="truncate">
                {tr(language, "Adicionar", "Add to cart", "Añadir")}
                <span className="hidden min-[380px]:inline">
                  {tr(language, " ao carrinho", "", " al carrito")}
                </span>
              </span>
            </span>
          )}
        </Button>
      </div>
    </article>
  );
}
