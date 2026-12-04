import assert from "node:assert/strict";
import test from "node:test";
import { RateLimiter, clientIp, hasAllowedOrigin } from "./rate-limit.ts";

test("bloqueia após o limite e liberta após a janela", () => {
  const limiter = new RateLimiter(2, 1_000);
  assert.equal(limiter.allows("ip", 0), true);
  assert.equal(limiter.allows("ip", 10), true);
  assert.equal(limiter.allows("ip", 20), false);
  assert.equal(limiter.allows("ip", 1_100), true);
});

test("limites por chave são independentes", () => {
  const limiter = new RateLimiter(1, 1_000);
  assert.equal(limiter.allows("a", 0), true);
  assert.equal(limiter.allows("b", 0), true);
  assert.equal(limiter.allows("a", 1), false);
});

test("origem ausente é rejeitada", () => {
  const url = "https://www.uffastore.pt/api/newsletter";
  assert.equal(hasAllowedOrigin(new Request(url, { method: "POST" })), false);
});

test("origens da loja e locais são aceites", () => {
  const url = "https://www.uffastore.pt/api/newsletter";
  assert.equal(
    hasAllowedOrigin(
      new Request(url, { method: "POST", headers: { origin: "https://uffastore.pt" } }),
    ),
    true,
  );
  assert.equal(
    hasAllowedOrigin(
      new Request("http://127.0.0.1:8080/api/newsletter", {
        method: "POST",
        headers: { referer: "http://localhost:8080/" },
      }),
    ),
    true,
  );
});

test("origem de outro site é rejeitada", () => {
  const request = new Request("https://www.uffastore.pt/api/contacto", {
    method: "POST",
    headers: { origin: "https://site-exemplo.com" },
  });
  assert.equal(hasAllowedOrigin(request), false);
});

test("subdomínio forjado do host do pedido é rejeitado", () => {
  const request = new Request("https://uffastore.pt/api/contacto", {
    method: "POST",
    headers: { origin: "https://malicioso.uffastore.pt" },
  });
  assert.equal(hasAllowedOrigin(request), false);
});

test("localhost não é aceite em pedidos de produção", () => {
  const request = new Request("https://www.uffastore.pt/api/contacto", {
    method: "POST",
    headers: { origin: "http://localhost:3000" },
  });
  assert.equal(hasAllowedOrigin(request), false);
});

test("pedido local com origem externa é rejeitado", () => {
  const request = new Request("http://localhost:8080/api/contacto", {
    method: "POST",
    headers: { origin: "https://site-exemplo.com" },
  });
  assert.equal(hasAllowedOrigin(request), false);
});

test("clientIp usa a última entrada do x-forwarded-for (não a do cliente)", () => {
  const request = new Request("https://www.uffastore.pt/api/newsletter", {
    method: "POST",
    headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1, 203.0.113.7" },
  });
  assert.equal(clientIp(request), "203.0.113.7");
});

test("clientIp recorre ao x-real-ip e nunca devolve vazio", () => {
  const comRealIp = new Request("https://www.uffastore.pt/api/newsletter", {
    method: "POST",
    headers: { "x-real-ip": "198.51.100.9" },
  });
  assert.equal(clientIp(comRealIp), "198.51.100.9");

  const semCabecalhos = new Request("https://www.uffastore.pt/api/newsletter", { method: "POST" });
  assert.equal(clientIp(semCabecalhos), "unknown");
});
