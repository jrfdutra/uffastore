/**
 * Limite de pedidos por IP, em memória. Em serverless é por instância (best
 * effort): serve para travar abuso casual sem exigir base de dados nem serviço
 * externo. A proteção definitiva continua a ser a validação no servidor.
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(limit: number, windowMs: number, maxKeys = 5_000) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.maxKeys = maxKeys;
  }

  allows(key: string, now = Date.now()): boolean {
    const cutoff = now - this.windowMs;
    const previous = this.hits.get(key) ?? [];
    const recent = previous.filter((at) => at > cutoff);

    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }

    recent.push(now);
    if (this.hits.size >= this.maxKeys && !this.hits.has(key)) {
      this.hits.delete(this.hits.keys().next().value ?? "");
    }
    this.hits.set(key, recent);
    return true;
  }
}

/**
 * IP do cliente, confiando apenas nos cabeçalhos definidos pela plataforma.
 * Usa a última entrada de `x-forwarded-for` (a mais próxima do nosso proxy):
 * as anteriores podem ser escritas pelo próprio cliente e serviriam para
 * contornar o limite de pedidos.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",");
    const last = parts[parts.length - 1]?.trim().slice(0, 64);
    if (last) return last;
  }
  return request.headers.get("x-real-ip")?.trim().slice(0, 64) || "unknown";
}

const CANONICAL_HOSTS = new Set(["uffastore.pt", "www.uffastore.pt"]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Bloqueia pedidos com Origin/Referer de outro site.
 *
 * A allowlist é fixa (nunca derivada do Host do pedido, que pode ser forjado)
 * e o `localhost` só é aceite quando o próprio pedido é local. `*.vercel.app`
 * só é aceite quando o pedido veio desse mesmo deployment de pré-visualização.
 */
export function hasAllowedOrigin(request: Request): boolean {
  const raw = request.headers.get("origin") ?? request.headers.get("referer");
  // Pedidos mutáveis feitos por browsers enviam sempre Origin; sem ele, não
  // há forma fiável de confirmar a origem.
  if (!raw) return false;

  try {
    const origin = new URL(raw).hostname.toLowerCase();
    const expected = new URL(request.url).hostname.toLowerCase();

    if (CANONICAL_HOSTS.has(origin)) return true;
    // Em desenvolvimento/testes, só um pedido local com origem local é aceite.
    if (LOCAL_HOSTS.has(expected) && LOCAL_HOSTS.has(origin)) {
      return true;
    }
    return expected.endsWith(".vercel.app") && origin === expected;
  } catch {
    return false;
  }
}
