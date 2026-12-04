/**
 * Dados legais da loja.
 *
 * IMPORTANTE: preencher os campos marcados como "A preencher" antes de
 * publicar em produção. A ausência destes dados (NIF, sede e contacto
 * telefónico) é uma falha legal e de confiança do consumidor.
 */
export const company = {
  legalName: "UFFA Store",
  tradingName: "UFFA Store",
  nif: "A preencher",
  address: "Porto, Portugal",
  email: "atendimento@uffastore.pt",
  phone: "A preencher",
  complaintsBook: "https://www.livroreclamacoes.pt/inicio",
  country: "Portugal",
  credit: "OrbitDev",
} as const;

export const legalLastUpdated = "4 de dezembro de 2026";

/**
 * Os campos legais ainda não fornecidos pelo titular estão marcados como
 * "A preencher". Nunca devem ser publicados tal e qual: este helper permite
 * esconder o campo até existir um valor real.
 */
export function isProvided(value: string): boolean {
  const clean = value.trim().toLowerCase();
  return clean.length > 0 && clean !== "a preencher";
}
