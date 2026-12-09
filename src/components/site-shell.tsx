import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Menu,
  Moon,
  PackageSearch,
  ShoppingBag,
  Sun,
  Instagram,
  Search,
  MapPin,
  Minus,
  Plus,
  Trash2,
  MessageSquare,
  Copy,
  Heart,
  HelpCircle,
  ChevronDown,
  Snowflake,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { copy, money, type Language, type Product } from "@/lib/shop-data";
import { BRANDS, brandNames } from "@/lib/brands";
import { modelsForBrand } from "@/lib/models";
import { useShop } from "@/lib/shop-context";
import { tr } from "@/lib/i18n";
import { rotuloTamanhoDoProduto } from "@/lib/variantes";
import { textoPersonalizacao } from "@/lib/personalizacao";
import { imagemDoItem } from "@/lib/imagem-produto";
import { company } from "@/lib/legal";
import {
  useCallback,
  useEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
  type FormEvent as ReactFormEvent,
  type ReactNode,
} from "react";

/** Etiqueta do tamanho de um item do carrinho ("Único" quando não há escala). */
function sizeLabel(product: Product | undefined, size: number): string {
  return rotuloTamanhoDoProduto(product, size);
}

/** Sobe a página ao topo, respeitando quem prefere menos movimento. */
function scrollPageToTop() {
  if (typeof window === "undefined") return;
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  window.scrollTo({ top: 0, left: 0, behavior: reduceMotion ? "auto" : "smooth" });
}

function CartDrawer() {
  const s = useShop(),
    t = copy[s.language];
  const [couponCode, setCouponCode] = useState("");

  const handleShareWhatsApp = () => {
    const itemsText = s.cart
      .map((item) => {
        const p = s.catalog.find((c) => c.id === item.productId);
        return `${item.quantity}x ${p?.name || item.productId} (Tam: ${sizeLabel(p, item.size)})`;
      })
      .join(", ");
    const text = `🛒 Carrinho UFFA Store:\n${itemsText}\nTotal: ${money(s.subtotal)}\nVisita: ${window.location.origin}`;
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const handleCopyCart = async () => {
    const itemsText = s.cart
      .map((item) => {
        const p = s.catalog.find((c) => c.id === item.productId);
        return `${item.quantity}x ${p?.name || item.productId} (Tam: ${sizeLabel(p, item.size)})`;
      })
      .join(", ");
    const text = `🛒 Carrinho UFFA Store: ${itemsText} — Total: ${money(s.subtotal)}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(tr(s.language, "Carrinho copiado!", "Cart copied!", "¡Carrito copiado!"));
    } catch {
      toast.error(tr(s.language, "Erro ao copiar.", "Error copying.", "Error al copiar."));
    }
  };

  return (
    <Sheet open={s.cartOpen} onOpenChange={s.setCartOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`${t.cart} (${s.count})`}
          className="relative"
        >
          <ShoppingBag className="size-6" />
          <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-brand-foreground text-[10px] font-bold text-brand dark:bg-brand dark:text-brand-strong">
            {s.count}
          </span>
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-display text-3xl uppercase">{t.cart}</SheetTitle>
          <SheetDescription>
            {s.count} {t.results}
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-5 overflow-auto py-5">
          {s.cart.length === 0 ? (
            <div className="grid h-full place-items-center text-center text-muted-foreground">
              <div>
                <ShoppingBag className="mx-auto mb-3 size-9" />
                <p>{t.empty}</p>
              </div>
            </div>
          ) : (
            s.cart.map((item) => {
              const p = s.catalog.find((x) => x.id === item.productId);
              if (!p) {
                return (
                  <div
                    key={`${item.productId}-${item.size}-${item.color ?? "unica"}-${item.cord ?? "cord"}-${item.personalizacao?.corda ?? ""}-${item.personalizacao?.fio ?? ""}-${item.personalizacao?.corAirForce ?? ""}`}
                    className="flex items-center justify-between gap-3 border-b border-border pb-5"
                  >
                    <div className="min-w-0">
                      <p className="font-bold">
                        {tr(
                          s.language,
                          "Modelo indisponível",
                          "Unavailable model",
                          "Modelo no disponible",
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{item.productId}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0"
                      onClick={() =>
                        s.removeFromCart(
                          item.productId,
                          item.size,
                          item.color,
                          item.cord,
                          item.personalizacao,
                        )
                      }
                      aria-label={t.remove}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                );
              }
              const variant = p.sizes.find(
                (sz) =>
                  sz.size === item.size &&
                  (item.color ? sz.color === item.color : true) &&
                  (item.cord ? sz.cord === item.cord : true),
              );
              const unitPrice = item.unitPrice ?? variant?.price ?? p.price;
              const colorName = p.colors?.find((c) => c.slug === item.color)?.name;
              const cordName = p.cords?.find((c) => c.slug === item.cord)?.name;
              return (
                <div
                  key={`${item.productId}-${item.size}-${item.color ?? "unica"}-${item.cord ?? "cord"}-${item.personalizacao?.corda ?? ""}-${item.personalizacao?.fio ?? ""}-${item.personalizacao?.corAirForce ?? ""}`}
                  className="grid grid-cols-[84px_1fr] gap-3 border-b border-border pb-5"
                >
                  <img
                    src={imagemDoItem(p, item)}
                    alt=""
                    width={1664}
                    height={2080}
                    className="aspect-[4/5] h-full w-full bg-product object-cover"
                  />
                  <div>
                    <div className="flex justify-between gap-2">
                      <div>
                        <p className="font-bold">{p.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {colorName ? `${colorName} · ` : ""}
                          {cordName ? `${cordName} · ` : ""}
                          {t.size} {rotuloTamanhoDoProduto(p, item.size)}
                        </p>
                        {textoPersonalizacao(item.personalizacao) && (
                          <p className="mt-1 text-[11px] font-bold uppercase text-primary">
                            {textoPersonalizacao(item.personalizacao)}
                          </p>
                        )}
                      </div>
                      <p className="font-bold">{money(unitPrice * item.quantity)}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center border border-border">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 rounded-none"
                          onClick={() =>
                            s.updateQuantity(
                              item.productId,
                              item.size,
                              item.quantity - 1,
                              item.color,
                              item.cord,
                              item.personalizacao,
                            )
                          }
                          aria-label={tr(
                            s.language,
                            "Diminuir quantidade",
                            "Decrease quantity",
                            "Disminuir cantidad",
                          )}
                        >
                          <Minus />
                        </Button>
                        <span className="w-8 text-center text-sm">{item.quantity}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 rounded-none"
                          onClick={() =>
                            s.updateQuantity(
                              item.productId,
                              item.size,
                              item.quantity + 1,
                              item.color,
                              item.cord,
                              item.personalizacao,
                            )
                          }
                          aria-label={tr(
                            s.language,
                            "Aumentar quantidade",
                            "Increase quantity",
                            "Aumentar cantidad",
                          )}
                        >
                          <Plus />
                        </Button>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() =>
                          s.removeFromCart(
                            item.productId,
                            item.size,
                            item.color,
                            item.cord,
                            item.personalizacao,
                          )
                        }
                        aria-label={t.remove}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
        {s.cart.length > 0 && (
          <div className="border-t border-border pt-5 space-y-4">
            {/* Coupon input */}
            <div className="flex gap-2">
              <Input
                placeholder={tr(
                  s.language,
                  "Código de desconto",
                  "Discount code",
                  "Código de descuento",
                )}
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                className="h-10 rounded-none text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 rounded-none text-xs px-4"
                onClick={() => {
                  s.applyCoupon(couponCode);
                  setCouponCode("");
                }}
              >
                {tr(s.language, "Aplicar", "Apply", "Aplicar")}
              </Button>
            </div>

            {s.coupon && (
              <div className="flex items-center justify-between gap-2 text-xs bg-primary/10 text-primary px-3 py-1.5 font-bold">
                <span className="min-w-0 break-all">
                  Código: {s.coupon.code}
                  <span className="block font-normal">Aplicado no checkout da Shopify</span>
                </span>
                <button
                  type="button"
                  onClick={s.removeCoupon}
                  className="underline hover:opacity-80"
                >
                  {tr(s.language, "Remover", "Remove", "Eliminar")}
                </button>
              </div>
            )}

            <div className="flex justify-between text-lg font-bold">
              <span>{t.subtotal}</span>
              <div className="text-right">
                <span className="price-outline">{money(s.subtotal)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-none text-xs"
                onClick={handleShareWhatsApp}
              >
                <MessageSquare className="size-3.5 mr-1 text-green-600" />
                WhatsApp
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-none text-xs"
                onClick={handleCopyCart}
              >
                <Copy className="size-3.5 mr-1" />
                {tr(s.language, "Copiar", "Copy", "Copiar")}
              </Button>
            </div>

            <Button asChild size="lg" className="h-12 w-full rounded-none">
              <Link to="/checkout" onClick={() => s.setCartOpen(false)}>
                {t.checkout}
              </Link>
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function MobileNav({
  open,
  onOpenChange,
  onHome,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHome: (event?: ReactMouseEvent) => void;
}) {
  const { language, catalog } = useShop(),
    t = copy[language];
  const navigate = useNavigate();
  const location = useRouterState({ select: (state) => state.location });
  const close = () => onOpenChange(false);
  const currentBrand = (location.search as { brand?: (typeof BRANDS)[number] })?.brand;
  const currentCampaign = (location.search as { category?: string })?.category;
  const isBlackFridayActive =
    location.pathname === "/catalogo" &&
    (currentCampaign === "blackfriday" || currentCampaign === "promocoes");
  const [expandedBrand, setExpandedBrand] = useState<string | null>(null);
  const [mobileQuery, setMobileQuery] = useState("");

  // Pesquisa a partir do menu mobile, mantendo a marca em que estamos.
  const submitMobileSearch = (event: ReactFormEvent) => {
    event.preventDefault();
    const q = mobileQuery.trim();
    if (!q) return;
    void navigate({
      to: "/catalogo",
      search: { ...(currentBrand ? { brand: currentBrand } : {}), q },
    });
    close();
  };

  // Ao abrir o menu, mostra logo os modelos da marca em que estamos.
  useEffect(() => {
    if (open) setExpandedBrand(currentBrand ?? null);
  }, [open, currentBrand]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t.menu}>
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-full">
        <SheetHeader className="items-start text-left">
          <SheetTitle asChild>
            <Link
              to="/"
              onClick={onHome}
              aria-label="UFFA Store — Início"
              className="flex items-center gap-2.5 leading-none text-foreground dark:text-brand"
            >
              <span className="font-display text-4xl uppercase tracking-wide">UFFA</span>
              <span className="flex flex-col gap-1">
                <span className="font-display text-xs uppercase leading-none tracking-[0.28em]">
                  STORE
                </span>
                <span aria-hidden className="h-[3px] w-full bg-current" />
              </span>
            </Link>
          </SheetTitle>
          <SheetDescription>
            {tr(
              language,
              "Para quem pisa forte no estilo!",
              "For those who step strong in style!",
              "¡Para quienes pisan fuerte en el estilo!",
            )}
          </SheetDescription>
        </SheetHeader>
        <nav className="mt-10 flex flex-col">
          <form onSubmit={submitMobileSearch} className="relative mb-2" role="search">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={mobileQuery}
              onChange={(e) => setMobileQuery(e.target.value)}
              placeholder={t.search}
              aria-label={t.search}
              className="h-12 rounded-none pl-10"
            />
          </form>
          <div className="border-b border-border">
            <Link
              to="/catalogo"
              search={{ category: "blackfriday" }}
              onClick={close}
              aria-current={isBlackFridayActive ? "page" : undefined}
              className={`flex items-center gap-2.5 py-4 text-left font-display text-3xl uppercase ${
                isBlackFridayActive ? "text-primary font-black" : "text-foreground"
              }`}
            >
              <Snowflake className="size-6 text-primary animate-pulse" />
              Christmas Day's
            </Link>
          </div>
          {BRANDS.map((brand) => {
            const isMobActive =
              location.pathname === "/catalogo" &&
              (location.search as { brand?: string })?.brand === brand;
            const isExpanded = expandedBrand === brand;
            const models = modelsForBrand(catalog, brand);
            return (
              <div key={brand} className="border-b border-border">
                <div
                  className={`flex items-center justify-between font-display text-3xl uppercase ${
                    isMobActive ? "text-primary font-black" : "text-foreground"
                  }`}
                >
                  <Link
                    to="/catalogo"
                    search={{ brand }}
                    onClick={close}
                    className="flex-1 py-4 text-left"
                  >
                    {brandNames[brand][language]}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setExpandedBrand(isExpanded ? null : brand)}
                    aria-expanded={isExpanded}
                    aria-label={tr(
                      language,
                      `Modelos ${brandNames[brand][language]}`,
                      `${brandNames[brand][language]} models`,
                      `Modelos ${brandNames[brand][language]}`,
                    )}
                    className="grid size-11 place-items-center"
                  >
                    <ChevronDown
                      aria-hidden="true"
                      className={`size-5 transition-transform duration-200 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>

                {isExpanded && (
                  <div className="pb-4 pl-1">
                    <Link
                      to="/catalogo"
                      search={{ brand }}
                      onClick={close}
                      className="block py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground"
                    >
                      {tr(language, "Todos os modelos", "All models", "Todos los modelos")}
                    </Link>
                    {models.map((model) => (
                      <Link
                        key={model.id}
                        to="/catalogo"
                        search={{ brand, model: model.id }}
                        onClick={close}
                        className="block py-2 font-display text-xl uppercase"
                      >
                        {model.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <Link
            to="/favoritos"
            onClick={close}
            className="mt-6 font-semibold text-primary flex items-center gap-2"
          >
            <Heart className="size-4" />
            {tr(language, "Lista de Desejos", "Wishlist", "Lista de Deseos")}
          </Link>
          <Link
            to="/ajuda"
            onClick={close}
            className="mt-4 font-semibold text-primary flex items-center gap-2"
          >
            <HelpCircle className="size-4" />
            {tr(language, "Ajuda e Contactos", "Help & Contacts", "Ayuda y Contactos")}
          </Link>
          <Link to="/rastreio" onClick={close} className="mt-4 font-semibold text-primary">
            {t.track}
          </Link>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

export function SiteShell({ children }: { children: ReactNode }) {
  const s = useShop(),
    t = copy[s.language];
  const { setCartOpen } = s;
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useRouterState({ select: (state) => state.location });
  const pathname = location.pathname;
  const currentBrand = (location.search as { brand?: string })?.brand;

  /**
   * Clique na logo: fecha os menus abertos, garante que estamos na página
   * inicial e só depois sobe ao topo — assim o scroll suave não é anulado
   * pela reposição de posição do router.
   */
  const goHome = useCallback(
    (event?: ReactMouseEvent) => {
      if (event) {
        // Deixa o browser tratar de abrir noutro separador/janela.
        const modifier = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (modifier || event.button !== 0) return;
        event.preventDefault();
      }
      setCartOpen(false);
      setMobileNavOpen(false);
      if (pathname !== "/") {
        void navigate({ to: "/", resetScroll: false }).then(() => {
          requestAnimationFrame(scrollPageToTop);
        });
        return;
      }
      scrollPageToTop();
    },
    [navigate, pathname, setCartOpen],
  );

  useEffect(() => setCartOpen(false), [pathname, setCartOpen]);
  useEffect(() => {
    document.documentElement.lang = s.language;
  }, [s.language]);
  return (
    <div className="min-h-screen bg-background text-foreground pb-16 lg:pb-0">
      <div className="bg-foreground px-4 py-2 text-center text-xs font-bold uppercase text-background dark:bg-brand dark:text-brand-foreground">
        {t.pickup}
      </div>
      <header className="sticky top-0 z-40 border-b border-brand-strong/20 bg-brand text-brand-foreground dark:border-brand/30 dark:bg-black dark:text-brand">
        <div className="mx-auto flex h-16 md:h-20 max-w-7xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            <MobileNav open={mobileNavOpen} onOpenChange={setMobileNavOpen} onHome={goHome} />
            <Link
              to="/"
              aria-label="UFFA Store — Início"
              onClick={goHome}
              className="flex items-center gap-2.5 leading-none"
            >
              <span className="font-display text-4xl md:text-5xl uppercase tracking-wide">
                UFFA
              </span>
              <span className="flex flex-col gap-1">
                <span className="font-display text-xs md:text-sm uppercase leading-none tracking-[0.28em]">
                  STORE
                </span>
                <span aria-hidden className="h-[6px] w-full bg-current" />
              </span>
            </Link>
          </div>
          <nav className="hidden h-full items-center gap-4 xl:gap-6 lg:flex">
            {BRANDS.map((brand) => {
              const isActive = pathname === "/catalogo" && currentBrand === brand;
              return (
                <Link
                  key={brand}
                  to="/catalogo"
                  search={{ brand }}
                  className={`group relative flex h-full items-center text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isActive
                      ? "text-brand-foreground dark:text-brand"
                      : "text-brand-foreground/85 hover:text-brand-foreground dark:text-brand/85 dark:hover:text-brand"
                  }`}
                >
                  <span className="relative py-1">
                    {brandNames[brand][s.language]}
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0 left-1/2 -translate-x-1/2 h-[3px] bg-[#4A2B33] dark:bg-[#E1A0B4] transition-all duration-300 ease-out ${
                        isActive
                          ? "w-full opacity-100"
                          : "w-0 opacity-0 group-hover:w-full group-hover:opacity-100"
                      }`}
                    />
                  </span>
                </Link>
              );
            })}
            <Link
              to="/ajuda"
              className={`group relative flex h-full items-center text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                pathname === "/ajuda"
                  ? "text-brand-foreground dark:text-brand"
                  : "text-brand-foreground/85 hover:text-brand-foreground dark:text-brand/85 dark:hover:text-brand"
              }`}
            >
              <span className="relative py-1">
                {tr(s.language, "Ajuda", "Help", "Ayuda")}
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-1/2 -translate-x-1/2 h-[3px] bg-[#4A2B33] dark:bg-[#E1A0B4] transition-all duration-300 ease-out ${
                    pathname === "/ajuda"
                      ? "w-full opacity-100"
                      : "w-0 opacity-0 group-hover:w-full group-hover:opacity-100"
                  }`}
                />
              </span>
            </Link>
          </nav>
          <div className="flex items-center gap-1">
            <Select value={s.language} onValueChange={(v) => s.setLanguage(v as Language)}>
              <SelectTrigger
                aria-label={tr(s.language, "Idioma", "Language", "Idioma")}
                className="h-10 w-[74px] border-0 px-2 font-bold shadow-none text-base"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pt">PT</SelectItem>
                <SelectItem value="en">EN</SelectItem>
                <SelectItem value="es">ES</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              onClick={s.toggleTheme}
              aria-label={tr(s.language, "Alternar tema", "Toggle theme", "Cambiar tema")}
            >
              {s.theme === "light" ? <Moon className="size-6" /> : <Sun className="size-6" />}
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label={tr(s.language, "Lista de Desejos", "Wishlist", "Lista de Deseos")}
              className="relative hidden sm:inline-flex size-11"
            >
              <Link to="/favoritos">
                <Heart className="size-6" />
                {s.wishlist.length > 0 && (
                  <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-brand-foreground text-[10px] font-bold text-brand dark:bg-brand dark:text-brand-strong">
                    {s.wishlist.length}
                  </span>
                )}
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="hidden sm:inline-flex size-11"
              aria-label={tr(s.language, "A minha encomenda", "My order", "Mi pedido")}
            >
              <Link to="/rastreio">
                <PackageSearch className="size-6" />
              </Link>
            </Button>
            <CartDrawer />
          </div>
        </div>
      </header>
      <main key={pathname}>{children}</main>
      <section className="border-t border-border bg-card/40 py-16 px-4 md:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              {tr(s.language, "Opiniões verificadas", "Verified reviews", "Opiniones verificadas")}
            </span>
            <h2 className="mt-2 font-display text-4xl uppercase tracking-wide md:text-5xl">
              {tr(s.language, "O que dizem os nossos clientes", "What our customers say", "Lo que dicen nuestros clientes")}
            </h2>
            <div className="mx-auto mt-3 h-1 w-16 bg-primary" />
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                name: "Mariana S.",
                location: "Lisboa",
                rating: 5,
                comment: {
                  pt: "Atendimento impecável e sapatilhas originais de alta qualidade. Chegaram super rápido!",
                  en: "Impeccable service and original high quality sneakers. Arrived super fast!",
                  es: "¡Servicio impecable y zapatillas originales de alta calidad. Llegaron super rápido!"
                }
              },
              {
                name: "Gonçalo R.",
                location: "Porto",
                rating: 5,
                comment: {
                  pt: "Adorei os cordões rope laces e o detalhe das caixas. Recomendo a 100% a Uffa Store!",
                  en: "Loved the rope laces and the box details. I 100% recommend Uffa Store!",
                  es: "¡Me encantaron los cordones rope laces y el detalle de las cajas. Recomiendo 100% Uffa Store!"
                }
              },
              {
                name: "Beatriz M.",
                location: "Coimbra",
                rating: 5,
                comment: {
                  pt: "Comprei os Campus 00 e são super confortáveis. Entrega em mãos no NorteShopping perfeita.",
                  en: "Bought the Campus 00 and they are super comfortable. Perfect hand delivery at NorteShopping.",
                  es: "Compré las Campus 00 y son súper cómodas. Entrega en mano en NorteShopping perfecta."
                }
              },
              {
                name: "Tiago P.",
                location: "Braga",
                rating: 5,
                comment: {
                  pt: "Qualidade topo e excelente comunicação no apoio ao cliente. Já estou a planear o próximo par!",
                  en: "Top quality and excellent customer support communication. Already planning the next pair!",
                  es: "Calidad top y excelente comunicación de atención al cliente. ¡Ya planeando el próximo par!"
                }
              },
            ].map((review, i) => (
              <div key={i} className="flex flex-col justify-between border border-border bg-background p-6 shadow-sm">
                <div>
                  <div className="flex gap-1 text-amber-400">
                    {Array.from({ length: review.rating }).map((_, j) => (
                      <span key={j} className="text-base">★</span>
                    ))}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                    "{review.comment[s.language] || review.comment.pt}"
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                  <span className="font-display text-sm uppercase tracking-wide">{review.name}</span>
                  <span className="text-xs text-muted-foreground">{review.location}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <footer className="border-t border-border bg-footer text-footer-foreground">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 md:grid-cols-2 md:px-6 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <Link
              to="/"
              aria-label="UFFA Store — Início"
              onClick={goHome}
              className="flex items-center gap-3 leading-none"
            >
              <span className="font-display text-5xl uppercase tracking-wide text-brand">UFFA</span>
              <span className="flex flex-col gap-1.5">
                <span className="font-display text-sm uppercase leading-none tracking-[0.28em] text-brand">
                  STORE
                </span>
                <span aria-hidden className="h-[3px] w-full bg-brand" />
              </span>
            </Link>
            <p className="mt-3 text-sm font-semibold tracking-wide text-footer-foreground">
              {tr(
                s.language,
                "Para quem pisa forte no estilo! 🎗️",
                "For those who step strong in style! 🎗️",
                "¡Para quienes pisan fuerte en el estilo! 🎗️",
              )}
            </p>
            <p className="mt-2 text-xs text-footer-muted">
              {tr(
                s.language,
                "Sapatilhas selecionadas · Entrega em mãos na zona do Porto",
                "Selected sneakers · Hand delivery in Porto area",
                "Zapatillas seleccionadas · Entrega en mano en la zona de Oporto",
              )}
            </p>
            <p className="mt-3 flex items-center gap-2 text-sm text-footer-muted">
              <MapPin className="size-4" />
              Porto, Portugal
            </p>
            <a
              href="https://www.instagram.com/uffastore.legit/"
              target="_blank"
              rel="noreferrer"
              className="mt-3 flex items-center gap-2 text-sm hover:text-brand"
            >
              <Instagram className="size-4" />
              @uffastore.legit
            </a>
          </div>
          <nav className="flex flex-col items-start gap-3 text-sm mt-8">
            <Link to="/catalogo" search={{}} className="hover:text-brand flex items-center gap-1.5">
              <ShoppingBag className="size-4" />
              {t.shop}
            </Link>
            <Link to="/favoritos" className="hover:text-brand flex items-center gap-1.5">
              <Heart className="size-4" />
              {tr(s.language, "Lista de Desejos", "Wishlist", "Lista de Deseos")}
            </Link>
            <Link to="/ajuda" className="hover:text-brand flex items-center gap-1.5">
              <HelpCircle className="size-4" />
              {tr(s.language, "Ajuda e Contactos", "Help & Contacts", "Ayuda y Contactos")}
            </Link>
            <Link to="/rastreio" className="font-bold text-brand">
              {t.track}
            </Link>
            <span aria-hidden className="my-2 h-px w-12 bg-footer-border" />
            <Link to="/privacidade" className="hover:text-brand">
              {tr(
                s.language,
                "Política de Privacidade",
                "Privacy Policy",
                "Política de Privacidad",
              )}
            </Link>
            <Link to="/termos" className="hover:text-brand">
              {tr(s.language, "Termos e Condições", "Terms & Conditions", "Términos y Condiciones")}
            </Link>
            <a
              href={company.complaintsBook}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-brand"
            >
              {tr(s.language, "Livro de Reclamações", "Complaints Book", "Libro de Reclamaciones")}
            </a>
          </nav>
        </div>
        <div className="border-t border-footer-border px-4 py-5 text-center text-xs text-footer-muted">
          <p>
            © 2026 {company.legalName} · {company.credit} · {company.address}
          </p>
          <p className="mt-1">
            {tr(
              s.language,
              "Todos os direitos reservados.",
              "All rights reserved.",
              "Todos los derechos reservados.",
            )}
          </p>
        </div>
      </footer>
      <MobileBottomNav />
    </div>
  );
}
