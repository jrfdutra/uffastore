import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { tr } from "@/lib/i18n";
import { useShop } from "@/lib/shop-context";

const REVIEWS = [
  {
    name: "Mariana S.",
    location: "Lisboa",
    rating: 5,
    comment: {
      pt: "Atendimento impecável e sapatilhas originais de alta qualidade. Chegaram super rápido!",
      en: "Impeccable service and original high quality sneakers. Arrived super fast!",
      es: "¡Servicio impecable y zapatillas originales de alta calidad. Llegaron super rápido!",
    },
  },
  {
    name: "Gonçalo R.",
    location: "Porto",
    rating: 5,
    comment: {
      pt: "Adorei os cordões rope laces e o detalhe das caixas. Recomendo a 100% a Uffa Store!",
      en: "Loved the rope laces and the box details. I 100% recommend Uffa Store!",
      es: "¡Me encantaron los cordones rope laces y el detalle de las cajas. Recomiendo 100% Uffa Store!",
    },
  },
  {
    name: "Beatriz M.",
    location: "Coimbra",
    rating: 5,
    comment: {
      pt: "Comprei os Campus 00 e são super confortáveis. Entrega em mãos no NorteShopping perfeita.",
      en: "Bought the Campus 00 and they are super comfortable. Perfect hand delivery at NorteShopping.",
      es: "Compré las Campus 00 y son súper cómodas. Entrega en mano en NorteShopping perfecta.",
    },
  },
  {
    name: "Tiago P.",
    location: "Braga",
    rating: 5,
    comment: {
      pt: "Qualidade topo e excelente comunicação no apoio ao cliente. Já estou a planear o próximo par!",
      en: "Top quality and excellent customer support communication. Already planning the next pair!",
      es: "Calidad top y excelente comunicación de atención al cliente. ¡Ya planeando el próximo par!",
    },
  },
];

export function ReviewsCarousel() {
  const { language } = useShop();
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: "start" });
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);

    const autoplay = setInterval(() => {
      if (emblaApi.canScrollNext()) {
        emblaApi.scrollNext();
      } else {
        emblaApi.scrollTo(0);
      }
    }, 6000);

    return () => {
      clearInterval(autoplay);
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  return (
    <section className="border-t border-border bg-card/40 py-16 px-4 md:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="text-center">
          <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            {tr(language, "Opiniões verificadas", "Verified reviews", "Opiniones verificadas")}
          </span>
          <h2 className="mt-2 font-display text-4xl uppercase tracking-wide md:text-5xl">
            {tr(
              language,
              "O que dizem os nossos clientes",
              "What our customers say",
              "Lo que dicen nuestros clientes",
            )}
          </h2>
          <div className="mx-auto mt-3 h-1 w-16 bg-primary" />
        </div>

        <div className="relative mt-12">
          <div className="overflow-hidden px-1 py-2" ref={emblaRef}>
            <div className="flex gap-6">
              {REVIEWS.map((review, i) => (
                <div
                  key={i}
                  className="flex flex-col justify-between border border-border bg-background p-6 shadow-sm min-w-0 shrink-0 grow-0 basis-full sm:basis-1/2 lg:basis-1/4"
                >
                  <div>
                    <div className="flex gap-1 text-amber-400">
                      {Array.from({ length: review.rating }).map((_, j) => (
                        <span key={j} className="text-base">
                          ★
                        </span>
                      ))}
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                      "{review.comment[language] || review.comment.pt}"
                    </p>
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                    <span className="font-display text-sm uppercase tracking-wide">
                      {review.name}
                    </span>
                    <span className="text-xs text-muted-foreground">{review.location}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={scrollPrev}
            className="absolute -left-3 sm:-left-5 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-md transition-colors hover:bg-accent"
            aria-label="Previous review"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            onClick={scrollNext}
            className="absolute -right-3 sm:-right-5 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-md transition-colors hover:bg-accent"
            aria-label="Next review"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
    </section>
  );
}
