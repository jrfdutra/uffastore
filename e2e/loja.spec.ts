import { test, expect, type Page } from "@playwright/test";

/**
 * Fluxo de compra ponta a ponta da UFFA Store.
 *
 * Nenhum pagamento real acontece: as chamadas GraphQL à Shopify para criar o
 * checkout são intercetadas e respondem com dados simulados.
 */

const PENDING_KEY = "uffa-pending-checkout-v1";
const CART_KEY = "uffa-cart";
const MOCK_CHECKOUT_URL = "https://mock-shopify.test/checkout?token=abc123";

/** Produto real da loja com várias unidades por tamanho (confirmado via API). */
const PRODUTO_COM_STOCK = "nike-air-force-chapa-dourada";

/**
 * Navegação robusta: o HTML vem do SSR e os recursos externos (fotos da Shopify)
 * podem abortar o evento `load`. `domcontentloaded` é suficiente para as asserções.
 */
async function irPara(
  page: Page,
  url: string,
  options?: { waitUntil?: "load" | "domcontentloaded" | "networkidle"; timeout?: number },
) {
  await expect(async () => {
    await page.goto(url, {
      waitUntil: options?.waitUntil ?? "domcontentloaded",
      timeout: options?.timeout ?? 30_000,
    });
  }).toPass({ timeout: 60_000 });
}

/** Limpa o estado local da loja (carrinho, cupão, encomenda pendente). */
async function limparEstado(page: Page) {
  await irPara(page, "/");
  await page.evaluate(() => window.localStorage.clear());
}

/** Interceta o GraphQL da Shopify: só o cartCreate é simulado. */
async function mockShopify(page: Page, mode: "ok" | "erro" = "ok") {
  await page.route("**/graphql.json", async (route) => {
    const body = route.request().postData() ?? "";
    if (!body.includes("cartCreate")) return route.continue();

    if (mode === "erro") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ errors: [{ message: "Shopify indisponível (simulado)" }] }),
      });
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: { cartCreate: { cart: { checkoutUrl: MOCK_CHECKOUT_URL }, userErrors: [] } },
      }),
    });
  });

  // Página final do checkout simulado (para onde o browser é redirecionado).
  await page.route("https://mock-shopify.test/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: "<!doctype html><title>Checkout simulado</title><h1>Checkout simulado da Shopify</h1>",
    }),
  );
}

/** Abre a página de um produto que se sabe ter stock. */
async function abrirProduto(page: Page, handle = PRODUTO_COM_STOCK) {
  await irPara(page, `/produto/${handle}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

/**
 * Escolhe o primeiro tamanho disponível e adiciona ao carrinho.
 * Repete as interações até a hidratação do React estar concluída (SSR primeiro).
 */
async function adicionarAoCarrinho(page: Page) {
  const seletorTamanho = page.getByRole("combobox", { name: "Seleciona um tamanho" });
  await expect(seletorTamanho).toBeEnabled();

  await expect(async () => {
    // A hidratação do SSR pode atrasar a abertura; repetimos até estabilizar.
    const lista = page.getByRole("listbox");
    if (await lista.isVisible().catch(() => false)) await page.keyboard.press("Escape");
    await seletorTamanho.click();
    await expect(lista).toBeVisible({ timeout: 2000 });
    // O foco tem de estar no contentor do Radix; sem isto as teclas são
    // enviadas para o trigger e o dropdown reabre em vez de selecionar.
    await lista.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(lista).toBeHidden({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });

  await expect(async () => {
    await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
    await expect(page.getByRole("button", { name: /^Carrinho \(1\)/ })).toBeVisible({
      timeout: 2000,
    });
  }).toPass({ timeout: 30_000 });
}

async function abrirCarrinho(page: Page) {
  await page.getByRole("button", { name: /^Carrinho \(/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

/** Abre o painel de filtros do catálogo (fechado por default). */
async function abrirFiltros(page: Page) {
  await expect(async () => {
    const botao = page.getByRole("button", { name: /Mostrar filtros|Ocultar filtros/i });
    if ((await botao.getAttribute("aria-expanded")) !== "true") await botao.click();
    await expect(page.locator("#catalogo-filtros")).toBeVisible();
  }).toPass({ timeout: 30_000 });
}

test.describe("Loja — navegação e catálogo", () => {
  test("a homepage carrega e o menu leva ao catálogo", async ({ page }) => {
    await irPara(page, "/");
    await expect(page).toHaveTitle(/Uffa/i);
    await expect(page.getByRole("link", { name: "UFFA Store — Início" }).first()).toBeVisible();

    await page.getByRole("link", { name: "Nike" }).first().click();
    await page.waitForURL(/\/catalogo/);
    await expect(page.getByPlaceholder("Pesquisar sneakers")).toBeVisible();
    await expect(page.locator("article").first()).toBeVisible();
  });

  test("a home não mostra sinais de demonstração", async ({ page }) => {
    await irPara(page, "/");

    await expect(page.getByRole("heading", { name: /Escolhe a tua marca/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /O que dizem por aí/i })).toHaveCount(0);
    await expect(page.getByText("Mais procurados")).toHaveCount(0);
    await expect(page.getByText("Mariana F.")).toHaveCount(0);
  });

  test("a loja abre sempre escura, mesmo com preferência antiga clara", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("uffa-theme", "light"));
    await irPara(page, "/");

    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");

    // O HTML vem do SSR: repetir até a hidratação ligar o handler do botão.
    await expect(async () => {
      await page.getByRole("button", { name: "Alternar tema" }).click();
      await expect(page.locator("html")).not.toHaveClass(/dark/, { timeout: 2000 });
    }).toPass({ timeout: 30_000 });

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("o carousel da home mostra apenas as capas online e Black Friday", async ({ page }) => {
    await irPara(page, "/");

    const slides = page.getByRole("group", { name: /^\d \/ 2$/ });
    await expect(slides).toHaveCount(2);
    await expect(slides.first().locator("img")).toHaveAttribute("src", /uffa-capa-home/);
    await expect(slides.nth(1).locator("img")).toHaveAttribute("src", /uffa-black-friday/);
    await expect(page.getByRole("button", { name: /Ver foto 2/ })).toHaveAttribute(
      "aria-current",
      "true",
    );

    await page.getByRole("button", { name: /Ver foto 2/ }).click();
    await expect(slides.nth(1).locator("img")).toHaveJSProperty("complete", true);
    expect(
      await slides
        .nth(1)
        .locator("img")
        .evaluate((img) => img.naturalWidth > 0),
    ).toBe(true);
  });

  test("o hero adapta-se a todas as larguras sem overflow", async ({ page }) => {
    for (const width of [320, 375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await irPara(page, "/");

      const hero = page.locator('section[aria-roledescription="carousel"]');
      const heroOverflow = await hero.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      );
      expect(heroOverflow, `overflow a ${width}px`).toBeLessThanOrEqual(1);

      const imagem = hero.locator('img[src*="uffa-capa-home"]');
      const larguraImagem = await imagem.evaluate((img) => img.getBoundingClientRect().width);
      expect(larguraImagem, `imagem a ${width}px`).toBeGreaterThanOrEqual(width - 1);

      // As duas capas partilham o mesmo recorte: centro em mobile, direita a partir de md.
      const enquadramento = width >= 768 ? "100% 50%" : "50% 50%";
      for (const capa of ["uffa-capa-home", "uffa-black-friday"]) {
        await expect(hero.locator(`img[src*="${capa}"]`), `${capa} a ${width}px`).toHaveCSS(
          "object-position",
          enquadramento,
        );
      }

      const ponto = await page.getByRole("button", { name: /Ver foto 2/ }).boundingBox();
      expect(ponto, `pontos a ${width}px`).toBeTruthy();
      expect(ponto!.x + ponto!.width, `pontos dentro do ecrã a ${width}px`).toBeLessThanOrEqual(
        width + 1,
      );
    }
  });

  test("o filtro de cores encontra sapatilhas com as cores da Shopify", async ({ page }) => {
    await irPara(page, "/catalogo");
    await abrirFiltros(page);

    // A Shopify guarda cores como "Preta", "Branco e Laranja" ou "All Black".
    // O filtro tem de as reconhecer através dos botões Preto e Branco.
    for (const cor of ["Preto", "Branco"]) {
      await expect(async () => {
        await page.getByTitle(cor, { exact: true }).click();
        await expect(page.getByText("Sem produtos encontrados.")).toBeHidden();
        expect(await page.locator("article").count()).toBeGreaterThan(0);
      }).toPass({ timeout: 30_000 });
    }
  });

  test("a pesquisa de modelos na homepage encontra resultados", async ({ page }) => {
    await irPara(page, "/");
    const pesquisa = page.getByPlaceholder(/Pesquisar modelos/);
    await expect(pesquisa).toBeVisible();

    // Repete até o React estar hidratado (o valor só persiste depois disso).
    await expect(async () => {
      await pesquisa.fill("dunk");
      await expect(page.getByText(/modelos encontrados/)).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });

    await expect(page.locator('#pesquisa a[href^="/produto/"]').first()).toBeVisible();
  });

  test("a Nike aparece em primeiro lugar nas marcas", async ({ page }) => {
    await irPara(page, "/");
    const navegacao = page.getByRole("navigation").first();
    const marcas = await navegacao.getByRole("link").allTextContents();
    expect(marcas.indexOf("Nike")).toBe(0);
    expect(marcas.indexOf("Adidas")).toBe(1);

    const quadros = page.locator("section").filter({ hasText: "Escolhe a tua marca" });
    await expect(quadros.getByRole("link").first()).toContainText("Nike");
  });

  test("a numeração dos tamanhos acompanha a marca selecionada", async ({ page }) => {
    await irPara(page, "/catalogo?brand=nike");
    await abrirFiltros(page);
    const escalaoNike = page.locator("fieldset").filter({ hasText: "Escalão de Tamanho" });
    await expect(escalaoNike.getByRole("button", { name: "Todos", exact: true })).toHaveCount(0);
    await expect(escalaoNike.getByRole("button", { name: /Criança/ })).toBeVisible();
    await expect(escalaoNike.getByRole("button", { name: /GS/ })).toBeVisible();
    await expect(escalaoNike.getByRole("button", { name: /Sénior/ })).toBeVisible();

    // O dropdown só responde depois da hidratação (o HTML vem do SSR).
    await expect(async () => {
      await escalaoNike.getByRole("combobox", { name: "Tamanho" }).click();
      await expect(page.getByRole("option", { name: "36.5", exact: true })).toBeVisible({
        timeout: 2000,
      });
    }).toPass({ timeout: 30_000 });
    await expect(page.getByRole("option", { name: "37", exact: true })).toHaveCount(0);
    await expect(page.getByRole("option", { name: "41.5", exact: true })).toHaveCount(0);
    await expect(page.getByRole("option", { name: "36 ⅔", exact: true })).toHaveCount(0);

    const totalNike = await page.locator("article").count();
    await page.getByRole("option", { name: "42", exact: true }).click();
    const com42 = page.locator("article");
    await expect(com42.first()).toBeVisible();
    const quantosCom42 = await com42.count();
    expect(quantosCom42).toBeGreaterThan(0);
    expect(quantosCom42).toBeLessThan(totalNike);

    await irPara(page, "/catalogo?brand=adidas");
    await abrirFiltros(page);
    const escalaoAdidas = page.locator("fieldset").filter({ hasText: "Escalão de Tamanho" });
    await expect(async () => {
      await escalaoAdidas.getByRole("combobox", { name: "Tamanho" }).click();
      await expect(page.getByRole("option", { name: "36 ⅔", exact: true })).toBeVisible({
        timeout: 2000,
      });
    }).toPass({ timeout: 30_000 });
    await expect(page.getByRole("option", { name: "36.5", exact: true })).toHaveCount(0);
  });

  test("cada marca mostra as suas subcategorias de modelo e filtra os produtos", async ({
    page,
  }) => {
    await irPara(page, "/catalogo?brand=nike");
    await abrirFiltros(page);
    const modelosNike = page.locator("fieldset").filter({ hasText: "Modelo" });
    await expect(modelosNike.getByRole("button", { name: /^Air Force/ })).toBeVisible();
    await expect(modelosNike.getByRole("button", { name: /^Dunk/ })).toBeVisible();
    await expect(modelosNike.getByRole("button", { name: /^Vomero 5/ })).toBeVisible();

    // O clique só tem efeito depois da hidratação do React (o HTML vem do SSR).
    await expect(async () => {
      await modelosNike.getByRole("button", { name: /^Dunk/ }).click();
      await expect(page).toHaveURL(/model=dunk/, { timeout: 2000 });
    }).toPass({ timeout: 30_000 });

    const dunks = page.locator("article");
    await expect(dunks.first()).toBeVisible();
    const titulosDunk = await dunks.allTextContents();
    expect(titulosDunk.length).toBeGreaterThan(0);
    for (const titulo of titulosDunk) expect(titulo).toMatch(/Dunk/i);

    await irPara(page, "/catalogo?brand=adidas");
    await abrirFiltros(page);
    const modelosAdidas = page.locator("fieldset").filter({ hasText: "Modelo" });
    await expect(modelosAdidas.getByRole("button", { name: /^Campus 00/ })).toBeVisible();
    await expect(modelosAdidas.getByRole("button", { name: /^Superstar/ })).toBeVisible();
    await expect(modelosAdidas.getByRole("button", { name: /^Dunk/ })).toHaveCount(0);
  });

  test("modelos com rope lace lideram as listagens", async ({ page }) => {
    await irPara(page, "/catalogo");
    await expect(page.locator("article").first()).toContainText(/Rope Lace/i);

    await irPara(page, "/catalogo?brand=nike&model=dunk");
    await expect(page.locator("article").first()).toContainText(/Rope Lace/i);

    await irPara(page, "/");
    const pesquisa = page.getByPlaceholder(/Pesquisar modelos/);
    await expect(async () => {
      await pesquisa.fill("air force");
      await expect(page.locator('#pesquisa a[href^="/produto/"]').first()).toContainText(
        /Rope Lace/i,
      );
    }).toPass({ timeout: 30_000 });
  });

  test("o catálogo lista produtos e a pesquisa filtra resultados", async ({ page }) => {
    await irPara(page, "/catalogo");
    const cartoes = page.locator("article");
    await expect(cartoes.first()).toBeVisible();
    const total = await cartoes.count();
    expect(total).toBeGreaterThan(5);

    const pesquisa = page.getByPlaceholder("Pesquisar sneakers");

    // Repete até o React estar hidratado (o valor só persiste depois disso).
    await expect(async () => {
      await pesquisa.fill("zzzzzzzz");
      await expect(page.locator("article")).toHaveCount(0, { timeout: 2000 });
    }).toPass({ timeout: 30_000 });

    await expect(async () => {
      await pesquisa.fill("dunk");
      const filtrados = await page.locator("article").count();
      expect(filtrados).toBeGreaterThan(0);
      expect(filtrados).toBeLessThan(total);
    }).toPass({ timeout: 30_000 });
  });

  test("o preço do cartão acompanha o tamanho escolhido (GS e Sénior)", async ({ page }) => {
    await irPara(page, "/catalogo?brand=nike");

    const cartao = page.locator("article").filter({ hasText: "AIR FORCE W/ ROPE LACES" }).first();
    await expect(cartao).toBeVisible();
    await expect(cartao.getByRole("combobox", { name: "Escolher tamanho" })).toBeVisible();
    await expect(cartao).toContainText("OFERTA");
    await expect(cartao).toContainText("LIMITADO AO STOCK EXISTENTE");

    const etiqueta = cartao.getByText("OFERTA", { exact: true }).locator("..");
    await expect(etiqueta).toHaveCSS("background-color", "oklch(0.64 0.12 2)");
    await expect(etiqueta).toHaveCSS("color", "rgb(0, 0, 0)");

    const blackFriday = cartao.getByText("BLACK FRIDAY", { exact: true });
    const [bfBox, ofertaBox] = await Promise.all([
      blackFriday.boundingBox(),
      etiqueta.boundingBox(),
    ]);
    expect(ofertaBox!.y).toBeGreaterThanOrEqual(bfBox!.y + bfBox!.height - 1);

    const outroCartao = page.locator("article").filter({ hasText: "NIKE DUNK LOW" }).first();
    await expect(outroCartao).not.toContainText("LIMITADO AO STOCK EXISTENTE");

    const escolherTamanho = async (tamanho: string) => {
      await expect(async () => {
        const lista = page.getByRole("listbox");
        if (await lista.isVisible().catch(() => false)) await page.keyboard.press("Escape");
        await cartao.getByRole("combobox", { name: "Escolher tamanho" }).click();
        await expect(lista).toBeVisible({ timeout: 2000 });
        await lista.focus();
        await lista.getByRole("option", { name: tamanho, exact: true }).click();
        await expect(lista).toBeHidden({ timeout: 2000 });
      }).toPass({ timeout: 30_000 });
    };

    // Sénior (42) e GS (39) têm preços diferentes no mesmo anúncio.
    await escolherTamanho("42");
    await expect(cartao).toContainText("139,99 €");
    await expect(cartao).not.toContainText("129,99 €");

    await escolherTamanho("39");
    await expect(cartao).toContainText("129,99 €");
    await expect(cartao).not.toContainText("139,99 €");
  });

  test("a página de produto mostra tamanhos, preço e permite escolher", async ({ page }) => {
    await limparEstado(page);
    await abrirProduto(page);
    await expect(page.getByRole("combobox", { name: "Seleciona um tamanho" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Adicionar ao carrinho|Seleciona um tamanho/ }),
    ).toBeVisible();
    await expect(page.getByText("OFERTA", { exact: true })).toBeVisible();
    await expect(page.getByText("LIMITADO AO STOCK EXISTENTE", { exact: true })).toBeVisible();
  });

  test("produto inexistente não rebenta a aplicação", async ({ page }) => {
    await irPara(page, "/produto/nao-existe-este-produto");
    await expect(page.locator("body")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

test.describe("Carrinho", () => {
  test("adicionar, aumentar quantidade e remover", async ({ page }) => {
    await limparEstado(page);
    await abrirProduto(page);
    await adicionarAoCarrinho(page);

    await abrirCarrinho(page);
    const dialog = page.getByRole("dialog");
    await expect(async () => {
      await dialog.getByRole("button", { name: "Aumentar quantidade" }).click();
      await expect(dialog.locator("span.w-8").first()).toHaveText("2", { timeout: 2000 });
    }).toPass({ timeout: 30_000 });

    await dialog.getByRole("button", { name: "Remover" }).click();
    await expect(dialog.getByText("O teu carrinho está vazio.")).toBeVisible();

    // Fecha o drawer para o botão do cabeçalho voltar à árvore de acessibilidade.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /^Carrinho \(0\)/ })).toBeVisible();
  });

  test("o carrinho sobrevive a um refresh", async ({ page }) => {
    await limparEstado(page);
    await abrirProduto(page);
    await adicionarAoCarrinho(page);

    await page.reload();
    await expect(page.getByRole("button", { name: /^Carrinho \(1\)/ })).toBeVisible();
    const guardado = await page.evaluate((key) => window.localStorage.getItem(key), CART_KEY);
    expect(guardado).toBeTruthy();
  });

  test("itens de produtos removidos não ficam contados no carrinho", async ({ page }) => {
    await page.addInitScript((key) => {
      window.localStorage.setItem(
        key,
        JSON.stringify([
          { productId: "produto-descontinuado", size: 42, quantity: 1, unitPrice: 99 },
        ]),
      );
    }, CART_KEY);

    await irPara(page, "/");
    await expect(page.getByRole("button", { name: /^Carrinho \(0\)/ })).toBeVisible();
    await expect
      .poll(() => page.evaluate((key) => window.localStorage.getItem(key), CART_KEY))
      .toBe("[]");

    await page.getByRole("button", { name: /^Carrinho \(0\)/ }).click();
    await expect(page.getByText("O teu carrinho está vazio.")).toBeVisible();
  });
});

test.describe("Códigos de desconto", () => {
  test("formato inválido é rejeitado; código válido é apenas guardado para a Shopify", async ({
    page,
  }) => {
    await limparEstado(page);
    await abrirProduto(page);
    await adicionarAoCarrinho(page);
    await abrirCarrinho(page);

    const dialog = page.getByRole("dialog");
    const campo = dialog.getByPlaceholder("Código de desconto");

    await campo.fill("CÓDIGO INVÁLIDO!");
    await dialog.getByRole("button", { name: "Aplicar" }).click();
    await expect(page.getByText("Código de desconto inválido.")).toBeVisible();
    await expect(dialog.getByText(/Código:/)).toHaveCount(0);

    await campo.fill("BLACK2026");
    await dialog.getByRole("button", { name: "Aplicar" }).click();
    await expect(dialog.getByText(/Código: BLACK2026/)).toBeVisible();
    await expect(dialog.getByText(/Aplicado no checkout da Shopify/)).toBeVisible();
    await expect(dialog.getByText(/line-through/)).toHaveCount(0);
  });
});

test.describe("Checkout", () => {
  test("carrinho vazio mostra o estado vazio e não permite pagar", async ({ page }) => {
    await limparEstado(page);
    await irPara(page, "/checkout");
    await expect(page.getByText("O teu carrinho está vazio.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Pagar agora" })).toHaveCount(0);
  });

  test("campos obrigatórios impedem o envio", async ({ page }) => {
    await limparEstado(page);
    await abrirProduto(page);
    await adicionarAoCarrinho(page);
    await irPara(page, "/checkout");

    await expect(page.getByRole("button", { name: "Pagar agora" })).toBeVisible();
    await page.getByRole("button", { name: "Pagar agora" }).click();

    // Validação nativa do browser: continua no checkout e o primeiro campo é inválido.
    await expect(page).toHaveURL(/\/checkout/);
    const nomeInvalido = await page.evaluate(() => {
      const campo = document.querySelector<HTMLInputElement>("form input[required]");
      return campo ? !campo.checkValidity() : false;
    });
    expect(nomeInvalido).toBe(true);
  });

  test("e-mail inválido é bloqueado pela validação do formulário", async ({ page }) => {
    await limparEstado(page);
    await abrirProduto(page);
    await adicionarAoCarrinho(page);
    await irPara(page, "/checkout");

    await page.getByPlaceholder("Ex: João").fill("João");
    await page.getByPlaceholder("Ex: Silva").fill("Silva");
    await page.getByPlaceholder("joao@exemplo.com").fill("nao-e-email");
    await page.getByPlaceholder("912 345 678").fill("912345678");
    await page.getByRole("button", { name: "Pagar agora" }).click();

    await expect(page).toHaveURL(/\/checkout/);
    const emailInvalido = await page.evaluate(() => {
      const campo = document.querySelector<HTMLInputElement>('form input[type="email"]');
      return campo ? !campo.checkValidity() : false;
    });
    expect(emailInvalido).toBe(true);
  });

  test("falha da Shopify mostra mensagem de erro e mantém o carrinho", async ({ page }) => {
    await limparEstado(page);
    await mockShopify(page, "erro");
    await abrirProduto(page);
    await adicionarAoCarrinho(page);
    await irPara(page, "/checkout");

    await page.getByPlaceholder("Ex: João").fill("João");
    await page.getByPlaceholder("Ex: Silva").fill("Silva");
    await page.getByPlaceholder("joao@exemplo.com").fill("joao@exemplo.com");
    await page.getByPlaceholder("912 345 678").fill("912345678");
    await page.getByRole("button", { name: "Pagar agora" }).click();

    await expect(page.getByText(/Shopify indisponível \(simulado\)/)).toBeVisible();
    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByRole("button", { name: /^Carrinho \(1\)/ })).toBeVisible();
  });

  test("sucesso guarda a compra e redireciona para o checkout da Shopify", async ({ page }) => {
    await limparEstado(page);
    await mockShopify(page, "ok");
    await abrirProduto(page);
    await adicionarAoCarrinho(page);
    await irPara(page, "/checkout");

    await page.getByPlaceholder("Ex: João").fill("João");
    await page.getByPlaceholder("Ex: Silva").fill("Silva");
    await page.getByPlaceholder("joao@exemplo.com").fill("joao@exemplo.com");
    await page.getByPlaceholder("912 345 678").fill("912345678");
    await page.getByRole("button", { name: "Pagar agora" }).click();

    await page.waitForURL(/mock-shopify\.test/, { timeout: 30_000 });
    expect(page.url()).toContain("skip_shop_pay=true");
    expect(page.url()).toContain("return_url=");

    // A compra fica guardada no localStorage da origem da loja (não da Shopify).
    const estado = await page.context().storageState();
    const origem = estado.origins.find((item) => item.origin.includes("localhost:8080"));
    const guardado = origem?.localStorage.find((item) => item.name === PENDING_KEY)?.value;
    expect(guardado).toBeTruthy();
    const dados = JSON.parse(guardado as string);
    expect(dados.customerName).toBe("João Silva");
    expect(dados.email).toBe("joao@exemplo.com");
    expect(dados.items.length).toBeGreaterThan(0);
    expect(dados.items[0].quantity).toBe(1);
  });

  test("o local de recolha escolhido fica guardado na compra", async ({ page }) => {
    await limparEstado(page);
    await mockShopify(page, "ok");
    await abrirProduto(page);
    await adicionarAoCarrinho(page);
    await irPara(page, "/checkout", { waitUntil: "networkidle" });

    const locais = page.getByTestId("pickup-locations");
    await expect(locais.getByRole("button", { name: /NorteShopping/ })).toBeVisible();
    await expect(locais.getByRole("button", { name: /Maia Jardim/ })).toBeVisible();
    await locais.getByRole("button", { name: /MarShopping/ }).click();

    await page.getByPlaceholder("Ex: João").fill("João");
    await page.getByPlaceholder("Ex: Silva").fill("Silva");
    await page.getByPlaceholder("joao@exemplo.com").fill("joao@exemplo.com");
    await page.getByPlaceholder("912 345 678").fill("912345678");
    await page.getByRole("button", { name: "Pagar agora" }).click();

    await page.waitForURL(/mock-shopify\.test/, { timeout: 30_000 });
    const estado = await page.context().storageState();
    const origem = estado.origins.find((item) => item.origin.includes("localhost:8080"));
    const guardado = origem?.localStorage.find((item) => item.name === PENDING_KEY)?.value;
    expect(guardado).toBeTruthy();
    expect(JSON.parse(guardado as string).pickupLocation).toBe("MarShopping");
  });
});

test.describe("Confirmação", () => {
  test("mostra os detalhes da compra pendente", async ({ page }) => {
    await limparEstado(page);
    const pendente = {
      at: new Date().toISOString(),
      customerName: "Maria Teste",
      email: "maria@exemplo.com",
      deliveryKey: "pickup",
      deliveryLabel: "Receber em mão no Porto",
      items: [
        {
          productId: PRODUTO_COM_STOCK,
          name: "Nike Air Force 1",
          size: 42,
          quantity: 1,
          unitPrice: 120,
        },
      ],
      subtotal: 120,
      shipping: 0,
      total: 120,
    };
    await page.addInitScript(([key, valor]) => window.localStorage.setItem(key, valor), [
      PENDING_KEY,
      JSON.stringify(pendente),
    ] as const);

    await irPara(page, "/confirmacao");
    await expect(page.getByText("Maria Teste")).toBeVisible();
    await expect(page.getByText("Nike Air Force 1")).toBeVisible();
    await expect(page.getByText(/120,00/).first()).toBeVisible();
  });

  test("sem compra pendente a página continua a funcionar", async ({ page }) => {
    await limparEstado(page);
    await irPara(page, "/confirmacao");
    await expect(page.getByRole("heading", { name: /Obrigado/i })).toBeVisible();
  });
});

test.describe("Expedição e link mágico", () => {
  test("a página indica que o código entra primeiro na Shopify", async ({ page }) => {
    await irPara(page, "/expedicao");
    await expect(page.getByText(/Marcar como cumprida/)).toBeVisible();
    await expect(page.getByText(/Usa este formulário apenas para reenviar/)).toBeVisible();
  });

  test("o webhook de fulfillment é fail-closed", async ({ request }) => {
    const endpoint = "/api/webhooks/shopify/orders-fulfilled";
    expect((await request.get(endpoint)).status()).toBe(405);
    expect((await request.post(endpoint, { data: {} })).status()).toBe(401);
  });

  test("a página interna regista o tracking e mostra o link enviado", async ({ page }) => {
    let sentToken = "";
    await page.route("**/api/orders/tracking", async (route) => {
      sentToken = route.request().headers()["x-admin-token"] ?? "";
      const body = JSON.parse(route.request().postData() ?? "") as Record<string, string>;
      expect(body["trackingCode"]).toBe("RR123456789PT");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          emailSent: true,
          trackingUrl: "https://www.uffastore.pt/rastreio?token=token-de-teste",
        }),
      });
    });

    await irPara(page, "/expedicao");
    await expect(async () => {
      await page.getByLabel("Token interno").fill("segredo-local");
      await page.getByLabel("Número da encomenda").fill("UFFA-48217");
      await page.getByLabel("E-mail do cliente").fill("cliente@exemplo.pt");
      await page.getByLabel("Código de rastreio").fill("RR123456789PT");
      await page.getByRole("button", { name: "Registar e enviar e-mail" }).click();
      await expect(page.getByText("Envio registado e e-mail enviado.")).toBeVisible({
        timeout: 2_000,
      });
    }).toPass({ timeout: 30_000 });

    expect(sentToken).toBe("segredo-local");
    await expect(
      page.getByText("https://www.uffastore.pt/rastreio?token=token-de-teste"),
    ).toBeVisible();
  });

  test("o link mágico mostra o envio e o atalho para o CTT", async ({ page }) => {
    await page.route("**/api/orders/tracking?token=*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          order: {
            orderNumber: "UFFA-48217",
            trackingCode: "RR123456789PT",
            carrier: "CTT Expresso",
            estimatedDelivery: "2026-11-25",
            issuedAt: Date.parse("2026-11-22T12:00:00.000Z"),
            expiresAt: Date.parse("2026-12-06T12:00:00.000Z"),
          },
        }),
      });
    });

    await irPara(page, "/rastreio?token=token-de-teste");
    await expect(page.getByRole("heading", { name: "UFFA-48217" })).toBeVisible();

    const link = page.getByRole("link", { name: "Ver no CTT" });
    await expect(link).toBeVisible();
    expect(await link.getAttribute("href")).toContain("objects=RR123456789PT");
  });
});

test.describe("Rastreio", () => {
  test("o código redireciona para o CTT com o código pré-preenchido", async ({ page }) => {
    await limparEstado(page);
    await page.route("https://www.ctt.pt/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<h1>CTT</h1>" }),
    );
    await irPara(page, "/rastreio", { waitUntil: "networkidle" });

    await expect(page.getByLabel("E-mail da compra")).toHaveCount(0);
    await page.getByLabel("Código de rastreio").fill("RR123456789PT");
    await page.getByRole("button", { name: "Abrir no CTT" }).click();

    await expect(page).toHaveURL(/objects=RR123456789PT/);
    await expect(page).toHaveURL(/request_locale=pt/);
  });

  test("o código é normalizado antes de abrir o CTT", async ({ page }) => {
    await limparEstado(page);
    await page.route("https://www.ctt.pt/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "<h1>CTT</h1>" }),
    );
    await irPara(page, "/rastreio", { waitUntil: "networkidle" });

    await page.getByLabel("Código de rastreio").fill(" rr 123456789 pt ");
    await page.getByRole("button", { name: "Abrir no CTT" }).click();

    await expect(page).toHaveURL(/objects=RR123456789PT/);
  });
});

test.describe("Pesquisa de satisfação", () => {
  test("sem token a página de avaliação indica que o link não é válido", async ({ page }) => {
    await irPara(page, "/avaliar");
    await expect(page.getByRole("heading", { name: "Link indisponível" })).toBeVisible();
  });

  test("o servidor rejeita tokens inválidos e pedidos ao cron sem segredo", async ({ request }) => {
    const nps = await request.get("/api/nps?token=token-invalido");
    expect(nps.status()).toBe(401);

    const cron = await request.get("/api/cron/nps");
    expect(cron.status()).toBe(401);
  });

  test("o cliente dá uma nota de 0 a 5 e deixa um comentário", async ({ page }) => {
    let guardado: { token: string; score: number; comment: string } | null = null;
    await page.route(
      (url) => url.pathname === "/api/nps",
      async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              order: { orderNumber: "#1002", customerName: "Ana", score: null, comment: null },
            }),
          });
          return;
        }
        guardado = (await route.request().postDataJSON()) as {
          token: string;
          score: number;
          comment: string;
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true }),
        });
      },
    );

    await irPara(page, "/avaliar?token=token-de-teste");
    await expect(page.getByRole("heading", { name: "Como correu?" })).toBeVisible();

    await page.getByRole("button", { name: "Nota 4 de 5" }).click();
    await page.getByLabel("Comentário (opcional)").fill("Gostei da rapidez de entrega.");
    await page.getByRole("button", { name: "Enviar resposta" }).click();

    await expect(page.getByRole("heading", { name: "Obrigada! 💗" })).toBeVisible();
    expect(guardado).toEqual({
      token: "token-de-teste",
      score: 4,
      comment: "Gostei da rapidez de entrega.",
    });
  });
});

test.describe("Formulário de contacto", () => {
  const FOTO_PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
    "base64",
  );

  test("troca ou defeito exige fotografia do produto", async ({ page }) => {
    let pedido: unknown = null;
    await page.route(
      (url) => url.pathname === "/api/contacto",
      async (route) => {
        pedido = await route.request().postDataJSON();
        await route.fulfill({ status: 200, body: JSON.stringify({ success: true }) });
      },
    );

    // Esperar pela hidratação do React antes de interagir com o formulário.
    await irPara(page, "/ajuda", { waitUntil: "networkidle" });
    await page.getByLabel("Motivo *").selectOption("troca_defeito");
    await expect(page.getByText("Fotografia do produto *")).toBeVisible();

    await page.getByLabel("Nome *").fill("Ana");
    await page.getByLabel("Email *").fill("ana@exemplo.pt");
    await page.getByLabel("Mensagem *").fill("O produto chegou com um defeito.");
    await page.getByRole("button", { name: "Enviar mensagem" }).click();

    await expect(
      page.getByText("Para troca ou defeito, anexa uma fotografia do produto."),
    ).toBeVisible();
    expect(pedido).toBeNull();
  });

  test("envia a fotografia em anexo ao apoio", async ({ page }) => {
    let pedido: {
      reason: string;
      image: { name: string; type: string; data: string } | null;
    } | null = null;
    await page.route(
      (url) => url.pathname === "/api/contacto",
      async (route) => {
        pedido = (await route.request().postDataJSON()) as typeof pedido;
        await route.fulfill({ status: 200, body: JSON.stringify({ success: true }) });
      },
    );

    await irPara(page, "/ajuda", { waitUntil: "networkidle" });
    await page.getByLabel("Motivo *").selectOption("troca_defeito");
    await expect(page.getByText("Fotografia do produto *")).toBeVisible();

    await page.getByLabel("Nome *").fill("Ana");
    await page.getByLabel("Email *").fill("ana@exemplo.pt");
    await page.getByLabel("Número de Encomenda (opcional)").fill("UFFA-48217");
    await page.getByLabel("Mensagem *").fill("A sola descolou depois de um dia de uso.");

    await page.locator("#contact-image").setInputFiles({
      name: "defeito.png",
      mimeType: "image/png",
      buffer: FOTO_PNG,
    });
    await expect(page.getByRole("img", { name: "Pré-visualização" })).toBeVisible();
    await expect(page.getByText("defeito", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Enviar mensagem" }).click();

    await expect(page.getByRole("heading", { name: "Mensagem Enviada!" })).toBeVisible();
    expect(pedido).not.toBeNull();
    expect(pedido?.reason).toBe("troca_defeito");
    expect(pedido?.image?.type).toBe("image/jpeg");
    expect(pedido?.image?.name).toBe("defeito");
    expect(pedido?.image?.data).toBeTruthy();
  });

  test("o servidor rejeita pedidos malformados", async ({ request }) => {
    const response = await request.post("/api/contacto", {
      data: { name: "", email: "invalido", message: "" },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).reason).toBe("missing_fields");
  });
});

test.describe("Mobile", () => {
  test("o carousel usa a capa vertical e não cria overflow @mobile", async ({ page }) => {
    await irPara(page, "/");

    const slides = page.getByRole("group", { name: /^\d \/ 2$/ });
    await expect(slides).toHaveCount(2);
    await expect(slides.nth(1).locator("source")).toHaveAttribute(
      "srcset",
      /uffa-black-friday-mobile/,
    );
    await expect(page.getByRole("button", { name: /Ver foto 2/ })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("menu mobile mostra os modelos da marca como submenu @mobile", async ({ page }) => {
    await irPara(page, "/");
    await expect(async () => {
      await page.getByRole("button", { name: "Menu" }).click();
      await expect(page.getByRole("dialog")).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });

    const menu = page.getByRole("dialog");
    const modelosNike = menu.getByRole("button", { name: "Modelos Nike" });
    await modelosNike.click();
    await expect(modelosNike).toHaveAttribute("aria-expanded", "true");
    await expect(menu.getByRole("link", { name: /^Air Force/ })).toBeVisible();
    await expect(menu.getByRole("link", { name: /^Dunk/ })).toBeVisible();
    await expect(menu.getByRole("link", { name: /^Vomero 5/ })).toBeVisible();

    await menu.getByRole("link", { name: /^Dunk/ }).click();
    await page.waitForURL(/brand=nike.*model=dunk|model=dunk.*brand=nike/);
    await expect(page.locator("article").first()).toBeVisible();
  });

  test("menu mobile inclui Blackfriday com a mesma fonte das marcas @mobile", async ({ page }) => {
    await irPara(page, "/");
    await expect(async () => {
      await page.getByRole("button", { name: "Menu" }).click();
      await expect(page.getByRole("dialog")).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });

    const menu = page.getByRole("dialog");
    const nike = menu.getByRole("link", { name: "Nike", exact: true });
    const blackfriday = menu.getByRole("link", { name: "Blackfriday", exact: true });
    await expect(blackfriday).toBeVisible();

    const [nikeFont, blackFridayFont] = await Promise.all([
      nike.evaluate((element) => getComputedStyle(element).fontSize),
      blackfriday.evaluate((element) => getComputedStyle(element).fontSize),
    ]);
    expect(blackFridayFont).toBe(nikeFont);

    await blackfriday.click();
    await page.waitForURL(/category=blackfriday/);
    await abrirFiltros(page);
    await expect(page.getByRole("button", { name: /Black Friday/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("menu mobile e compra completa até ao checkout @mobile", async ({ page }) => {
    await limparEstado(page);

    await expect(async () => {
      await page.getByRole("button", { name: "Menu" }).click();
      await expect(page.getByRole("dialog")).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });

    const menu = page.getByRole("dialog");
    await expect(menu).toBeVisible();
    await menu.getByRole("link", { name: "Nike" }).click();
    await page.waitForURL(/\/catalogo/);

    await abrirProduto(page);
    await adicionarAoCarrinho(page);
    await abrirCarrinho(page);
    await page.getByRole("dialog").getByRole("link", { name: "Finalizar compra" }).click();
    await page.waitForURL(/\/checkout/);
    await expect(page.getByRole("button", { name: "Pagar agora" })).toBeVisible();
  });
});
