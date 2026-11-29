/**
 * Anúncios que mostram a etiqueta "OFERTA — limitado ao stock existente".
 * A etiqueta é apenas visual: não altera preços, stock nem categorias.
 */
const OFERTAS_LIMITADAS = new Set(["nike-air-force-chapa-dourada"]);

export function temOfertaLimitada(produto: { id: string }): boolean {
  return OFERTAS_LIMITADAS.has(produto.id);
}
