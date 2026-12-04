import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Search, ShoppingBag, Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useShop } from "@/lib/shop-context";
import { tr } from "@/lib/i18n";

/**
 * Barra de navegação inferior (estilo Instagram), só em telemóvel.
 * Esconde-se ao descer e reaparece ao subir, para não tapar conteúdo.
 */
export function MobileBottomNav() {
  const { language, count, setCartOpen } = useShop();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      // Ignora micro-variações (rubber band do iOS) para evitar piscar.
      if (Math.abs(currentScrollY - lastScrollY.current) < 8) return;

      setIsVisible(!(currentScrollY > lastScrollY.current && currentScrollY > 100));
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const itemClass = (active: boolean) =>
    `flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold uppercase tracking-wide transition-colors ${
      active ? "text-primary" : "text-muted-foreground hover:text-foreground"
    }`;

  return (
    <nav
      aria-label={tr(language, "Navegação principal", "Main navigation", "Navegación principal")}
      className={`fixed inset-x-0 bottom-0 z-50 flex items-stretch border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur transition-transform duration-300 lg:hidden ${
        isVisible ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <Link
        to="/"
        className={itemClass(pathname === "/")}
        aria-current={pathname === "/" ? "page" : undefined}
      >
        <Home className="size-5" />
        {tr(language, "Início", "Home", "Inicio")}
      </Link>
      <Link
        to="/catalogo"
        search={{}}
        className={itemClass(pathname.startsWith("/catalogo"))}
        aria-current={pathname.startsWith("/catalogo") ? "page" : undefined}
      >
        <Search className="size-5" />
        {tr(language, "Pesquisa", "Search", "Buscar")}
      </Link>
      <button
        type="button"
        onClick={() => setCartOpen(true)}
        className={`relative ${itemClass(false)}`}
        // Nome diferente do botão do cabeçalho: dois controlos com o mesmo
        // rótulo acessível confundem leitores de ecrã (e testes).
        aria-label={`${tr(language, "Abrir carrinho", "Open cart", "Abrir carrito")} (${count})`}
      >
        <ShoppingBag className="size-5" />
        {count > 0 && (
          <span className="absolute right-[28%] top-1 grid size-4 place-items-center rounded-full bg-brand text-[9px] font-bold text-brand-foreground">
            {count > 9 ? "9+" : count}
          </span>
        )}
        {tr(language, "Carrinho", "Cart", "Carrito")}
      </button>
      <Link
        to="/favoritos"
        className={itemClass(pathname.startsWith("/favoritos"))}
        aria-current={pathname.startsWith("/favoritos") ? "page" : undefined}
      >
        <Heart className="size-5" />
        {tr(language, "Favoritos", "Wishlist", "Favoritos")}
      </Link>
    </nav>
  );
}
