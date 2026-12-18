import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUp, Search, SlidersHorizontal, Check, ChevronDown } from "lucide-react";
import { z } from "zod";
import { useMemo, useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  categoryNames,
  copy,
  isProductInCategory,
  type Category,
  type Language,
} from "@/lib/shop-data";
import { matchesColorFilter, type ColorFilter } from "@/lib/colors";
import { isProductOnSale } from "@/lib/sale";
import {
  BRANDS,
  brandNames,
  compareRopeLacesFirst,
  isProductInBrand,
  matchesModel,
  type Brand,
} from "@/lib/brands";
import { isProductInModel, modelsForBrand } from "@/lib/models";
import { useShop } from "@/lib/shop-context";
import { tr } from "@/lib/i18n";
import { escalaoPorTamanho, type Escalao } from "@/lib/precos";
import { ORDEM_ESCALOES } from "@/lib/variantes";

/** Modelo que deve abrir sempre as listagens onde aparece (Nike / Black Friday). */
const PRODUTO_EM_DESTAQUE = "nike-air-force-chapa-dourada";

function compareDestaquePrimeiro<T extends { id: string }>(a: T, b: T): number {
  return Number(b.id === PRODUTO_EM_DESTAQUE) - Number(a.id === PRODUTO_EM_DESTAQUE);
}

const searchSchema = z.object({
  // Marcas são o filtro principal. "category" mantém-se apenas para links
  // antigos e para a campanha Black Friday.
  brand: z.enum(BRANDS).optional(),
  /** Modelo dentro da marca (air-force, dunk, vomero-5, campus-00, ...). */
  model: z.string().optional(),
  q: z.string().optional(),
  category: z
    .enum(["promocoes", "lifestyle", "running", "limited", "personalizacao", "blackfriday"])
    .optional(),
  sg: z.enum(["crianca", "gs", "senior"]).optional(),
  size: z.coerce.number().optional(),
  cor: z.enum(["white", "black", "pink", "orange", "gray"]).optional(),
  max: z.coerce.number().optional(),
});

const groupNames: Record<Escalao, { pt: string; en: string; es: string }> = {
  crianca: { pt: "Criança", en: "Kids", es: "Niño" },
  gs: { pt: "GS", en: "GS", es: "GS" },
  senior: { pt: "Sénior", en: "Senior", es: "Sénior" },
};

/** Grelha de tamanhos a mostrar no filtro, derivada do catálogo real. */
type SizeGroup = {
  key: Escalao;
  name: { pt: string; en: string; es: string };
  options: { value: number; label: string }[];
};

function buildSizeGroups(catalog: { sizes: { size: number; label?: string }[] }[]): SizeGroup[] {
  const byEscalao = new Map<Escalao, Map<number, string>>();
  for (const product of catalog) {
    for (const item of product.sizes) {
      if (item.size <= 0) continue;
      const escalao = escalaoPorTamanho(item.size);
      const bucket = byEscalao.get(escalao) ?? new Map<number, string>();
      if (!bucket.has(item.size)) bucket.set(item.size, item.label ?? String(item.size));
      byEscalao.set(escalao, bucket);
    }
  }

  return ORDEM_ESCALOES.filter((escalao) => byEscalao.has(escalao)).map((escalao) => {
    const bucket = byEscalao.get(escalao)!;
    const options = [...bucket.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([value, label]) => ({ value, label }));
    const first = options[0];
    const last = options[options.length - 1];
    const range = first && last ? `${first.label}–${last.label}` : "";
    return {
      key: escalao,
      name: {
        pt: `${groupNames[escalao].pt} (${range})`,
        en: `${groupNames[escalao].en} (${range})`,
        es: `${groupNames[escalao].es} (${range})`,
      },
      options,
    };
  });
}

const availableColors: {
  slug: ColorFilter;
  name: Record<Language, string>;
  colorClass: string;
}[] = [
  {
    slug: "white",
    name: { pt: "Branco", en: "White", es: "Blanco" },
    colorClass: "bg-white border-black",
  },
  { slug: "black", name: { pt: "Preto", en: "Black", es: "Negro" }, colorClass: "bg-black" },
  { slug: "pink", name: { pt: "Rosa", en: "Pink", es: "Rosa" }, colorClass: "bg-pink-400" },
  {
    slug: "orange",
    name: { pt: "Laranja", en: "Orange", es: "Naranja" },
    colorClass: "bg-orange-500",
  },
  { slug: "gray", name: { pt: "Cinzento", en: "Gray", es: "Gris" }, colorClass: "bg-gray-400" },
];

export const Route = createFileRoute("/catalogo")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Catálogo — Uffa Store" },
      {
        name: "description",
        content: "Descobre sneakers Adidas, Nike, Puma, New Balance e Vans, selecionados no Porto.",
      },
      { property: "og:title", content: "Catálogo — Uffa Store" },
      { property: "og:description", content: "Sneakers selecionados no Porto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/catalogo" }],
  }),
  component: Catalog,
});

function Catalog() {
  const { language, catalog } = useShop(),
    t = copy[language],
    navigate = Route.useNavigate(),
    search = Route.useSearch();

  const appliedBrand: Brand | "all" = search.brand ?? "all";
  const appliedModel: string | "all" = search.model ?? "all";
  const appliedCategory: Category | "all" =
    search.category === "promocoes" ? "blackfriday" : (search.category ?? "all");
  const isBlackFriday = appliedCategory === "blackfriday";
  const appliedQuery = search.q ?? "";
  const appliedSizeGroup = search.sg ?? "all";
  const appliedSize =
    typeof search.size === "number" && Number.isFinite(search.size) ? search.size : "all";
  const appliedColor = (search.cor as ColorFilter | undefined) ?? "all";

  const [draftBrand, setDraftBrand] = useState<Brand | "all">(appliedBrand);
  const [draftModel, setDraftModel] = useState<string | "all">(appliedModel);
  const [draftCategory, setDraftCategory] = useState<Category | "all">(appliedCategory);
  const [draftQuery, setDraftQuery] = useState(appliedQuery);
  const [draftSizeGroup, setDraftSizeGroup] = useState<"all" | "crianca" | "gs" | "senior">(
    appliedSizeGroup,
  );
  const [draftSize, setDraftSize] = useState<number | "all">(appliedSize as number | "all");
  const [draftColor, setDraftColor] = useState<ColorFilter | "all">(appliedColor);

  // Sincroniza o rascunho quando os filtros aplicados mudam (ex.: voltar atrás).
  useEffect(() => {
    setDraftBrand(appliedBrand);
    setDraftModel(appliedModel);
    setDraftCategory(appliedCategory);
    setDraftQuery(appliedQuery);
    setDraftSizeGroup(appliedSizeGroup);
    setDraftSize(appliedSize as number | "all");
    setDraftColor(appliedColor);
  }, [
    appliedBrand,
    appliedModel,
    appliedCategory,
    appliedQuery,
    appliedSizeGroup,
    appliedSize,
    appliedColor,
  ]);

  const [showBackToTop, setShowBackToTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const brandCatalog = useMemo(
    () => catalog.filter((p) => p.status !== "inactive" && isProductInBrand(p, appliedBrand)),
    [catalog, appliedBrand],
  );
  const draftBrandCatalog = useMemo(
    () => catalog.filter((p) => p.status !== "inactive" && isProductInBrand(p, draftBrand)),
    [catalog, draftBrand],
  );
  const appliedSizeGroups = useMemo(() => buildSizeGroups(brandCatalog), [brandCatalog]);
  const sizeGroups = useMemo(() => buildSizeGroups(draftBrandCatalog), [draftBrandCatalog]);
  const modelOptions = useMemo(
    () => modelsForBrand(catalog, appliedBrand),
    [catalog, appliedBrand],
  );
  const draftModelOptions = useMemo(
    () => modelsForBrand(catalog, draftBrand),
    [catalog, draftBrand],
  );

  useEffect(() => {
    if (draftModel !== "all" && !draftModelOptions.some((option) => option.id === draftModel)) {
      setDraftModel("all");
    }
  }, [draftBrand, draftModel, draftModelOptions]);

  useEffect(() => {
    if (draftSize !== "all") {
      const exists = sizeGroups.some(
        (g) =>
          g.options.some((o) => o.value === draftSize) &&
          (draftSizeGroup === "all" || g.key === draftSizeGroup),
      );
      if (!exists) setDraftSize("all");
    }
  }, [draftBrand, draftCategory, draftSize, draftSizeGroup, sizeGroups]);

  const [minPrice, setMinPrice] = useState(0);
  const priceCeiling = useMemo(
    () => Math.max(250, Math.ceil(Math.max(0, ...catalog.map((p) => p.price)) / 10) * 10),
    [catalog],
  );
  const [draftMaxPrice, setDraftMaxPrice] = useState(priceCeiling);
  const appliedMaxPrice =
    typeof search.max === "number" && Number.isFinite(search.max) ? search.max : priceCeiling;
  useEffect(() => {
    setDraftMaxPrice(appliedMaxPrice);
  }, [appliedMaxPrice, priceCeiling]);

  const applyFilters = () => {
    navigate({
      search: () => ({
        brand: draftBrand === "all" ? undefined : draftBrand,
        model: draftModel === "all" ? undefined : draftModel,
        q: draftQuery.trim() || undefined,
        category: draftCategory === "all" ? undefined : draftCategory,
        sg: draftSizeGroup === "all" ? undefined : draftSizeGroup,
        size: draftSize === "all" ? undefined : draftSize,
        cor: draftColor === "all" ? undefined : draftColor,
        max: draftMaxPrice >= priceCeiling ? undefined : draftMaxPrice,
      }),
      replace: true,
    });
  };

  const clearFilters = () => {
    setDraftBrand("all");
    setDraftModel("all");
    setDraftCategory("all");
    setDraftQuery("");
    setDraftSizeGroup("all");
    setDraftSize("all");
    setDraftColor("all");
    setDraftMaxPrice(priceCeiling);
    navigate({ search: () => ({}), replace: true });
  };

  const brand = appliedBrand;
  const model = appliedModel;
  const category = appliedCategory;
  const query = appliedQuery;
  const selectedSizeGroup = appliedSizeGroup;
  const size = appliedSize as number | "all";
  const selectedColor = appliedColor;
  const maxPrice = appliedMaxPrice;

  const list = useMemo(
    () =>
      catalog
        .filter((p) => {
          if (p.status === "inactive") return false;
          if (!isProductInBrand(p, brand)) return false;
          if (!isProductInModel(p, model)) return false;
          // A campanha Black Friday inclui também tudo o que tem desconto,
          // mesmo quando a Shopify não marcou a categoria promocional.
          if (category !== "all" && !isProductInCategory(p, category)) {
            if (!(category === "blackfriday" && isProductOnSale(p))) return false;
          }
          if (!matchesModel(p, query)) return false;

          // Filtro de Preço
          if (p.price < minPrice || p.price > maxPrice) return false;

          // Filtro de Agrupamento de Escalão de Tamanho
          if (selectedSizeGroup !== "all") {
            const group = appliedSizeGroups.find((g) => g.key === selectedSizeGroup);
            if (
              group &&
              !p.sizes.some((s) => s.stock > 0 && group.options.some((o) => o.value === s.size))
            )
              return false;
          }

          // Filtro de Tamanho Específico (só produtos com stock nesse número)
          if (size !== "all" && !p.sizes.some((s) => s.size === size && s.stock > 0)) return false;

          // Filtro de Cor: a Shopify guarda nomes como "Preta" ou "Branco e
          // Laranja", por isso comparamos termos e não slugs exatos.
          if (selectedColor !== "all" && !matchesColorFilter(p, selectedColor)) return false;

          return true;
        })
        // Destaque da Nike primeiro, depois rope laces, em qualquer filtro ou pesquisa.
        .sort((a, b) => compareDestaquePrimeiro(a, b) || compareRopeLacesFirst(a, b)),
    [
      catalog,
      brand,
      model,
      category,
      query,
      minPrice,
      maxPrice,
      selectedSizeGroup,
      appliedSizeGroups,
      size,
      selectedColor,
    ],
  );

  const activeFilterCount = [
    brand !== "all",
    model !== "all",
    isBlackFriday,
    query.trim().length > 0,
    maxPrice < priceCeiling,
    selectedSizeGroup !== "all",
    size !== "all",
    selectedColor !== "all",
  ].filter(Boolean).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-16">
      <p className="text-xs font-bold uppercase text-primary">
        {tr(language, "Seleção Uffa", "Uffa selection", "Selección Uffa")}
      </p>
      <h1 className="font-display text-6xl uppercase md:text-8xl">
        {language === "pt" ? "Catálogo" : language === "es" ? "Catálogo" : "Shop all"}
      </h1>

      <div className={`mt-10 grid gap-8 ${filtersOpen ? "lg:grid-cols-[250px_1fr]" : ""}`}>
        <aside className={filtersOpen ? "space-y-7" : "lg:justify-self-start"}>
          <button
            type="button"
            onClick={() => setFiltersOpen((value) => !value)}
            aria-expanded={filtersOpen}
            aria-controls="catalogo-filtros"
            aria-label={tr(
              language,
              filtersOpen ? "Ocultar filtros" : "Mostrar filtros",
              filtersOpen ? "Hide filters" : "Show filters",
              filtersOpen ? "Ocultar filtros" : "Mostrar filtros",
            )}
            className="flex w-full items-center gap-2 border-b border-foreground pb-3 font-bold uppercase lg:w-auto"
          >
            <SlidersHorizontal className="size-4" />
            {t.filters}
            {activeFilterCount > 0 && (
              <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] text-primary-foreground">
                {activeFilterCount}
              </span>
            )}
            <ChevronDown
              aria-hidden="true"
              className={`ml-auto size-4 transition-transform lg:ml-1 ${filtersOpen ? "rotate-180" : ""}`}
            />
          </button>

          <div id="catalogo-filtros" className={filtersOpen ? "space-y-7" : "hidden"}>
            {/* Marcas */}
            <fieldset>
              <legend className="mb-3 text-xs font-bold uppercase">
                {tr(language, "Marca", "Brand", "Marca")}
              </legend>
              <div className="flex flex-wrap gap-2 lg:flex-col">
                {(["all", ...BRANDS] as const).map((value) => (
                  <Button
                    key={value}
                    variant={draftBrand === value ? "default" : "outline"}
                    size="sm"
                    className="justify-start rounded-none"
                    aria-pressed={brand === value}
                    onClick={() => {
                      setDraftBrand(value);
                      setDraftModel("all");
                    }}
                  >
                    {value === "all" ? t.all : brandNames[value][language]}
                  </Button>
                ))}
              </div>
            </fieldset>

            {/* Modelos dentro da marca selecionada */}
            {brand !== "all" && (
              <fieldset>
                <legend className="mb-3 text-xs font-bold uppercase">
                  {tr(language, "Modelo", "Model", "Modelo")}
                </legend>
                <div className="flex flex-wrap gap-2 lg:flex-col">
                  <Button
                    variant={draftModel === "all" ? "default" : "outline"}
                    size="sm"
                    className="justify-start rounded-none"
                    aria-pressed={model === "all"}
                    onClick={() => setDraftModel("all")}
                  >
                    {t.all}
                  </Button>
                  {draftModelOptions.map((option) => (
                    <Button
                      key={option.id}
                      variant={draftModel === option.id ? "default" : "outline"}
                      size="sm"
                      className="justify-start rounded-none"
                      aria-pressed={model === option.id}
                      onClick={() => setDraftModel(draftModel === option.id ? "all" : option.id)}
                    >
                      {option.label}{" "}
                      <span className="ml-1 text-[10px] opacity-60">({option.count})</span>
                    </Button>
                  ))}
                </div>
              </fieldset>
            )}

            {/* Campanha: filtro transversal às marcas */}
            <fieldset>
              <legend className="mb-3 text-xs font-bold uppercase">
                {tr(language, "Campanha", "Campaign", "Campaña")}
              </legend>
              <Button
                variant={draftCategory === "blackfriday" ? "default" : "outline"}
                size="sm"
                className="w-full justify-start rounded-none"
                aria-pressed={isBlackFriday}
                onClick={() =>
                  setDraftCategory(draftCategory === "blackfriday" ? "all" : "blackfriday")
                }
              >
                {categoryNames.blackfriday[language]}
              </Button>
            </fieldset>

            {/* Agrupamento de Tamanhos */}
            <fieldset>
              <legend className="mb-3 text-xs font-bold uppercase">
                {tr(language, "Escalão de Tamanho", "Size Category", "Categoría de Talla")}
              </legend>
              <div className="flex flex-wrap gap-2 lg:flex-col">
                {sizeGroups.map((group) => (
                  <Button
                    key={group.key}
                    variant={draftSizeGroup === group.key ? "default" : "outline"}
                    size="sm"
                    className="justify-start rounded-none text-xs"
                    aria-pressed={draftSizeGroup === group.key}
                    onClick={() => {
                      // Clicar no escalão ativo volta a todos os tamanhos, sem
                      // precisar de um botão "Todos" (que gerava confusão).
                      setDraftSizeGroup(draftSizeGroup === group.key ? "all" : group.key);
                      setDraftSize("all");
                    }}
                  >
                    {group.name[language]}
                  </Button>
                ))}
              </div>

              {/* Tamanho específico numa lista dropdown */}
              <div className="mt-3">
                <Select
                  value={draftSize === "all" ? "all" : String(draftSize)}
                  onValueChange={(value) => setDraftSize(value === "all" ? "all" : Number(value))}
                >
                  <SelectTrigger
                    className="h-9 w-full rounded-none border-border px-3 text-xs font-semibold"
                    aria-label={tr(language, "Tamanho", "Size", "Talla")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-none">
                    <SelectItem value="all" className="rounded-none py-2 text-xs">
                      {tr(language, "Todos os tamanhos", "All sizes", "Todas las tallas")}
                    </SelectItem>
                    {(draftSizeGroup === "all"
                      ? sizeGroups.flatMap((group) => group.options)
                      : (sizeGroups.find((g) => g.key === draftSizeGroup)?.options ?? [])
                    ).map((option) => (
                      <SelectItem
                        key={option.value}
                        value={String(option.value)}
                        className="rounded-none py-2 text-xs"
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </fieldset>

            {/* Filtro de Cores */}
            <fieldset>
              <legend className="mb-3 text-xs font-bold uppercase">
                {tr(language, "Cor", "Color", "Color")}
              </legend>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={draftColor === "all" ? "default" : "outline"}
                  size="sm"
                  className="h-8 rounded-none text-xs"
                  onClick={() => setDraftColor("all")}
                >
                  {t.all}
                </Button>
                {availableColors.map((col) => (
                  <button
                    key={col.slug}
                    type="button"
                    title={col.name[language]}
                    onClick={() => setDraftColor(draftColor === col.slug ? "all" : col.slug)}
                    className={`relative flex size-8 items-center justify-center border transition-all ${col.colorClass} ${
                      selectedColor === col.slug
                        ? "ring-2 ring-primary ring-offset-2"
                        : "border-border"
                    }`}
                  >
                    {draftColor === col.slug && (
                      <Check
                        className={`size-4 ${col.slug === "white" ? "text-black" : "text-white"}`}
                      />
                    )}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* Filtro de Preço */}
            <fieldset className="space-y-3">
              <legend className="text-xs font-bold uppercase">{t.price}</legend>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{minPrice} €</span>
                <span>{draftMaxPrice} €</span>
              </div>
              <div className="space-y-2">
                <label className="block text-[11px] text-muted-foreground uppercase">
                  {tr(language, "Preço máximo:", "Max price:", "Precio máximo:")} {draftMaxPrice} €
                  <input
                    type="range"
                    min="0"
                    max={priceCeiling}
                    step="5"
                    value={draftMaxPrice}
                    onChange={(e) => setDraftMaxPrice(Number(e.target.value))}
                    className="mt-1 w-full accent-primary"
                  />
                </label>
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <Button
                type="button"
                className="rounded-none font-bold uppercase tracking-wider"
                onClick={applyFilters}
              >
                {tr(language, "Buscar", "Search", "Buscar")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-none font-bold uppercase tracking-wider"
                onClick={clearFilters}
              >
                {tr(language, "Limpar", "Clear", "Limpiar")}
              </Button>
            </div>
          </div>
        </aside>

        <div>
          {category !== "personalizacao" && (
            <div className="sticky top-16 z-30 mb-8 bg-background py-3 md:top-20">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={draftQuery}
                    onChange={(e) => setDraftQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") applyFilters();
                    }}
                    placeholder={t.search}
                    aria-label={t.search}
                    className="h-12 rounded-none pl-10 pr-20"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    {list.length} {t.results}
                  </span>
                </div>
                <Button
                  type="button"
                  className="h-12 rounded-none px-5 font-bold uppercase tracking-wider"
                  onClick={applyFilters}
                >
                  {tr(language, "Buscar", "Search", "Buscar")}
                </Button>
              </div>
            </div>
          )}

          {category === "personalizacao" ? (
            <div className="py-24 text-center border border-dashed border-border bg-card/50 p-8">
              <span className="inline-block px-3 py-1 mb-4 text-xs font-bold uppercase tracking-widest bg-primary/10 text-primary rounded-full">
                {tr(language, "Em Desenvolvimento", "Under Construction", "En Construcción")}
              </span>
              <h2 className="font-display text-4xl uppercase md:text-5xl mb-3">
                {tr(
                  language,
                  "Serviço de Personalização",
                  "Customization Service",
                  "Servicio de Personalización",
                )}
              </h2>
              <p className="max-w-md mx-auto text-muted-foreground text-sm leading-relaxed mb-8">
                {tr(
                  language,
                  "Estamos a preparar uma experiência exclusiva para personalizares os teus pares com Rope Laces, pendentes, pérolas e chapas à medida. Brevemente disponível!",
                  "We are preparing an exclusive experience for you to customize your pairs with rope laces, charms, pearls, and custom tags. Coming soon!",
                  "Estamos preparando una experiencia exclusiva para personalizar tus pares con cordones especiales, dijes, perlas y chapas a medida. ¡Próximamente disponible!",
                )}
              </p>
              <Button asChild className="rounded-none font-bold uppercase tracking-wider">
                <Link to="/catalogo" search={{}}>
                  {tr(language, "Explorar Catálogo", "Explore Catalog", "Explorar Catálogo")}
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-3 gap-y-10 xl:grid-cols-3">
              {list.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  selectedSize={size !== "all" ? size : undefined}
                />
              ))}
            </div>
          )}

          {category !== "personalizacao" && !list.length && (
            <p className="py-20 text-center text-muted-foreground">
              {tr(
                language,
                "Sem produtos encontrados.",
                "No products found.",
                "No se encontraron productos.",
              )}
            </p>
          )}
        </div>
      </div>

      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label={tr(language, "Voltar ao topo", "Back to top", "Volver arriba")}
          title={tr(language, "Voltar ao topo", "Back to top", "Volver arriba")}
          className="fixed bottom-6 right-6 z-30 grid size-11 place-items-center rounded-full border border-primary bg-primary text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <ArrowUp aria-hidden="true" className="size-5" />
        </button>
      )}
    </div>
  );
}
