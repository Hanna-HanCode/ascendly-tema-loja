#!/usr/bin/env node
// Barra de compra do celular e blocos de venda da página de produto.
// Uso: SHOP_DOMAIN=... LOJA_SENHA=... node scripts/testar-barra.mjs <id do tema> <handle com variantes, disponível> [handle esgotado]
import { chromium } from 'playwright-core'

const [temaId, handle, esgotado] = process.argv.slice(2)
const loja = process.env.SHOP_DOMAIN
const navegador = await chromium.launch({ channel: 'chrome', headless: true })
const pagina = await (await navegador.newContext({ viewport: { width: 390, height: 844 } })).newPage()
const erros = []
pagina.on('pageerror', (e) => erros.push(e.message))
let falhas = 0
const ok = (cond, nome) => { console.log(`${cond ? '  ok   ' : '  FALHA '}${nome}`); if (!cond) falhas++ }
const tirarPrevia = () => pagina.addStyleTag({ content: '#PBarNextFrameWrapper, #preview-bar-iframe { display: none !important }' })

await pagina.goto(`https://${loja}/password`)
if (await pagina.locator('input[type="password"]').count()) {
  await pagina.fill('input[type="password"]', process.env.LOJA_SENHA)
  await pagina.press('input[type="password"]', 'Enter')
  await pagina.waitForLoadState('load')
}
await pagina.goto(`https://${loja}/products/${handle}?preview_theme_id=${temaId}`, { waitUntil: 'load' })
await tirarPrevia()
const barra = pagina.locator('[data-barra-compra]')
const rolar = async (y) => { await pagina.evaluate((v) => window.scrollTo(0, v), y); await pagina.waitForTimeout(300) }

ok(!(await barra.isVisible()), 'barra escondida no topo da página')
await pagina.locator('[data-opcao] label').nth(1).click()
await rolar(2200)
ok(await barra.isVisible(), 'barra aparece depois que o botão sai da tela')
const nomeEscolhido = await pagina.evaluate(() => {
  const d = JSON.parse(document.querySelector('[data-produto-json]').textContent)
  return d.variantes.find((v) => String(v.id) === document.querySelector('[data-com-js]').value).nome
})
ok((await pagina.locator('[data-barra-nome]').innerText()) === nomeEscolhido, 'barra mostra a variante escolhida')
const alvo = await pagina.locator('[data-barra-botao]').boundingBox()
ok(alvo.height >= 44 && alvo.x + alvo.width <= 390, 'botão da barra tem altura de toque e cabe na tela')
await pagina.locator('[data-barra-botao]').click()
await pagina.locator('[data-aviso-carrinho]:not([hidden])').waitFor({ timeout: 10000 })
const [aviso, caixa] = [await pagina.locator('[data-aviso-carrinho]').boundingBox(), await barra.boundingBox()]
ok(aviso.y + aviso.height <= caixa.y, 'aviso do carrinho fica acima da barra')
ok((await pagina.locator('[data-contador-carrinho] [aria-hidden]').innerText()).trim() === '1', 'botão da barra adiciona ao carrinho')
await rolar(0)
ok(!(await barra.isVisible()), 'barra some num salto de volta ao topo')
await rolar(999999)
const base = await pagina.locator('.rodape__pagamentos').last().boundingBox()
ok(!base || base.y + base.height <= (await barra.boundingBox()).y, 'fim do rodapé não fica atrás da barra')
await pagina.locator('.secao-fechamento a.botao').click()
await pagina.waitForTimeout(400)
const compra = await pagina.locator('#comprar').boundingBox()
ok(compra.y >= 0 && compra.y < 300, 'botão do fechamento leva à compra')
await pagina.setViewportSize({ width: 1280, height: 900 })
await rolar(2200)
ok(!(await barra.isVisible()), 'barra não aparece no computador')
if (esgotado) {
  await pagina.goto(`https://${loja}/products/${esgotado}?preview_theme_id=${temaId}`, { waitUntil: 'load' })
  ok(await barra.count() === 0 && await pagina.locator('.fechamento').count() === 0, 'produto esgotado não tem barra nem fechamento')
}
ok(erros.length === 0, `nenhum erro de JavaScript${erros.length ? `: ${erros.join(' | ')}` : ''}`)
await navegador.close()
console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
