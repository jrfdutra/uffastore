import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Search, ShoppingBag, Heart, PackageSearch } from "lucide-react";
import { useShop } from "@/lib/shop-context";
import { tr } from "@/lib/i18n";
import { copy } from "@/lib/shop-data";
import { useState, useEffect } from "react";

export function MobileBottomNav() {
  const { language, count, setCartOpen } = useShop();
  const t = copy[language];
  const [isVisible, setIsVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY && currentScrollY > 100) {
        // Scrolling down
        setIsVisible(false);
      } else {
        // Scrolling up
        setIsVisible(true);
      }
      setLastScrollY(currentScrollY);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY]);

  return (
    <div
      className={`fixed bottom-0 left-0 z-50 flex h-16 w-full items-center justify-around border-t border-border bg-background transition-transform duration-300 lg:hidden ${
        isVisible ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <Link to="/" className="flex flex-col items-center gap-1 p-2 text-xs text-foreground">
        <Home className="size-5" />
        {tr(language, "Início", "Home", "Inicio")}
      </Link>
      <Link to="/catalogo" className="flex flex-col items-center gap-1 p-2 text-xs text-foreground">
        <Search className="size-5" />
        {tr(language, "Pesquisa", "Search", "Buscar")}
      </Link>
      <button
        onClick={() => setCartOpen(true)}
        className="flex flex-col items-center gap-1 p-2 text-xs text-foreground relative"
        aria-label={`${t.cart} (${count})`}
      >
        <ShoppingBag className="size-5" />
        {count > 0 && (
          <span className="absolute right-4 top-1 grid size-4 place-items-center rounded-full bg-brand text-[9px] font-bold text-brand-foreground">
            {count}
          </span>
        )}
        {tr(language, "Carrinho", "Cart", "Carrito")}
      </button>
      <Link
        to="/favoritos"
        className="flex flex-col items-center gap-1 p-2 text-xs text-foreground"
      >
        <Heart className="size-5" />
        {tr(language, "Favoritos", "Wishlist", "Favoritos")}
      </Link>
    </div>
  );
}
