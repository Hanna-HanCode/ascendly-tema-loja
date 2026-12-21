#!/usr/bin/env node
// Fluxo de compra no tema da loja de desenvolvimento: escolher variante, adicionar, ver o contador,
// abrir o carrinho, mudar a quantidade e remover. Usa o Chrome instalado.
// Uso: SHOP_DOMAIN=... LOJA_SENHA=... node scripts/testar-compra.mjs <id do tema> <handle do produto com variantes>
import { chromium } from 'playwright-core'

const [temaId, handle] = process.argv.slice(2)
const loja = process.env.SHOP_DOMAIN
const navegador = await chromium.launch({ channel: 'chrome', headless: true })
const pagina = await (await navegador.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
const erros = []
pagina.on('pageerror', (e) => erros.push(e.message))
let falhas = 0
const ok = (cond, nome) => { console.log(`${cond ? '  ok   ' : '  FALHA '}${nome}`); if (!cond) falhas++ }

await pagina.goto(`https://${loja}/password`)
if (await pagina.locator('input[type="password"]').count()) {
  await pagina.fill('input[type="password"]', process.env.LOJA_SENHA)
  await pagina.press('input[type="password"]', 'Enter')
  await pagina.waitForLoadState('load')
}
await pagina.goto(`https://${loja}/products/${handle}?preview_theme_id=${temaId}`, { waitUntil: 'load' })

const radios = pagina.locator('[data-opcao] input[type="radio"]')
const total = await radios.count()
ok(total > 1, `produto tem ${total} valores de opção`)
const precoAntes = await pagina.locator('[data-produto-preco]').innerText()
const idAntes = await pagina.locator('[data-com-js]').inputValue()
await pagina.locator('[data-opcao] label').nth(1).click()
const idDepois = await pagina.locator('[data-com-js]').inputValue()
ok(idAntes !== idDepois, 'trocar a opção troca a variante enviada')
ok(new URL(pagina.url()).searchParams.get('variant') === idDepois, 'o endereço ganha ?variant= da escolhida')
ok(await pagina.locator('select[data-sem-js]').isDisabled(), 'o seletor sem JS fica desligado')

await pagina.click('[data-quantidade-passo="1"]')
ok((await pagina.inputValue('input[name="quantity"]')) === '2', 'botão + sobe a quantidade para 2')

await pagina.click('[data-botao-comprar]')
await pagina.locator('[data-aviso-carrinho]:not([hidden])').waitFor({ timeout: 10000 })
ok(true, 'aviso "adicionado" aparece sem recarregar')
ok((await pagina.locator('[data-contador-carrinho] [aria-hidden]').innerText()).trim() === '2', 'contador do carrinho mostra 2')

await pagina.goto(`https://${loja}/cart?preview_theme_id=${temaId}`, { waitUntil: 'load' })
ok(await pagina.locator('.item-carrinho').count() === 1, 'carrinho tem 1 linha')
const totalAntes = await pagina.locator('.carrinho__total').innerText()
await pagina.locator('.item-carrinho [data-quantidade-passo="1"]').click()
await pagina.waitForLoadState('load')
await pagina.waitForFunction((t) => document.querySelector('.carrinho__total')?.innerText !== t, totalAntes, { timeout: 10000 })
ok((await pagina.inputValue('.item-carrinho input[name="updates[]"]')) === '3', 'mudar a quantidade no carrinho atualiza para 3')
await pagina.screenshot({ path: 'fotos/1440-cart-com-item.png', fullPage: true })

await pagina.click('.item-carrinho__remover')
await pagina.waitForLoadState('load')
ok(await pagina.locator('.carrinho__vazio').count() === 1, 'remover deixa o carrinho vazio')
ok(precoAntes.length > 0, 'preço aparece')
ok(erros.length === 0, `sem erro de JS${erros.length ? ': ' + erros.join(' | ') : ''}`)
await navegador.close()
console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
