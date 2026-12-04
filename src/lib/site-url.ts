const CANONICAL_ORIGIN = "https://www.uffastore.pt";

/** Hosts aceites quando o link é inferido do pedido (proteção contra host header poisoning). */
const ALLOWED_HOSTS = new Set([
  "uffastore.pt",
  "www.uffastore.pt",
  "localhost",
  "127.0.0.1",
  "[::1]",
]);

function isAllowedHost(host: string): boolean {
  const name = host.toLowerCase();
  if (ALLOWED_HOSTS.has(name)) return true;
  // Só o deployment de pré-visualização atual é aceite — não qualquer
  // *.vercel.app, que poderia gerar links para um domínio alheio.
  const vercelUrl = process.env["VERCEL_URL"]?.trim().toLowerCase();
  return Boolean(vercelUrl && name === vercelUrl);
}

/** Origem pública usada nos links de e-mail (configurada ou inferida do pedido). */
export function publicOrigin(request: Request): string {
  const configured = process.env["PUBLIC_SITE_URL"]?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return CANONICAL_ORIGIN;

  // Um Host adulterado nunca deve entrar num e-mail enviado ao cliente.
  // IPv6 vem entre parênteses retos (ex.: [::1]:8080), por isso o corte do
  // porto não pode ser um simples split(":").
  const hostname = host.startsWith("[")
    ? (host.slice(0, host.indexOf("]") + 1) || host).toLowerCase()
    : (host.split(":")[0] ?? "").toLowerCase();
  if (!isAllowedHost(hostname)) return CANONICAL_ORIGIN;

  const proto =
    request.headers.get("x-forwarded-proto") ??
    (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]"
      ? "http"
      : "https");
  return `${proto}://${host}`;
}
