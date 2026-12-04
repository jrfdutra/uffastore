import assert from "node:assert/strict";
import test from "node:test";
import { publicOrigin } from "./site-url.ts";

function comEnv(valor: string | undefined, fn: () => void) {
  const anterior = process.env["PUBLIC_SITE_URL"];
  if (valor === undefined) delete process.env["PUBLIC_SITE_URL"];
  else process.env["PUBLIC_SITE_URL"] = valor;
  try {
    fn();
  } finally {
    if (anterior === undefined) delete process.env["PUBLIC_SITE_URL"];
    else process.env["PUBLIC_SITE_URL"] = anterior;
  }
}

test("PUBLIC_SITE_URL configurado tem precedência e perde a barra final", () => {
  comEnv("https://www.uffastore.pt/", () => {
    const request = new Request("https://exemplo.com/api", {
      headers: { host: "site-malicioso.example" },
    });
    assert.equal(publicOrigin(request), "https://www.uffastore.pt");
  });
});

test("Host adulterado cai no domínio canónico", () => {
  comEnv(undefined, () => {
    const request = new Request("https://exemplo.com/api", {
      headers: { host: "site-malicioso.example" },
    });
    assert.equal(publicOrigin(request), "https://www.uffastore.pt");
  });
});

test("Host legítimo é usado, com o protocolo indicado pelo proxy", () => {
  comEnv(undefined, () => {
    const request = new Request("https://exemplo.com/api", {
      headers: { host: "www.uffastore.pt", "x-forwarded-proto": "https" },
    });
    assert.equal(publicOrigin(request), "https://www.uffastore.pt");
  });
});

test("localhost usa http e continua a ser aceite em desenvolvimento", () => {
  comEnv(undefined, () => {
    const request = new Request("http://localhost:8080/api", {
      headers: { host: "localhost:8080" },
    });
    assert.equal(publicOrigin(request), "http://localhost:8080");
  });
});

test("só o deployment Vercel atual é aceite, não qualquer *.vercel.app", () => {
  comEnv(undefined, () => {
    const anterior = process.env["VERCEL_URL"];
    try {
      process.env["VERCEL_URL"] = "uffa-preview.vercel.app";
      const proprio = new Request("https://uffa-preview.vercel.app/api", {
        headers: { host: "uffa-preview.vercel.app", "x-forwarded-proto": "https" },
      });
      assert.equal(publicOrigin(proprio), "https://uffa-preview.vercel.app");

      const alheio = new Request("https://outro-site.vercel.app/api", {
        headers: { host: "outro-site.vercel.app", "x-forwarded-proto": "https" },
      });
      assert.equal(publicOrigin(alheio), "https://www.uffastore.pt");
    } finally {
      if (anterior === undefined) delete process.env["VERCEL_URL"];
      else process.env["VERCEL_URL"] = anterior;
    }
  });
});
