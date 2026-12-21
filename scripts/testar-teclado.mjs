#!/usr/bin/env node
// Menu e carrinho só com o teclado (RNF-003). Celular (390 px) para a gaveta do menu.
// Uso: SHOP_DOMAIN=... LOJA_SENHA=... node scripts/testar-teclado.mjs <id do tema> <handle de produto>
import { chromium } from 'playwright-core'

const [temaId, handle] = process.argv.slice(2)
const loja = process.env.SHOP_DOMAIN
const navegador = await chromium.launch({ channel: 'chrome', headless: true })
const pagina = await (await navegador.newContext({ viewport: { width: 390, height: 844 } })).newPage()
let falhas = 0
const ok = (cond, nome) => { console.log(`${cond ? '  ok   ' : '  FALHA '}${nome}`); if (!cond) falhas++ }
const focado = () => pagina.evaluate(() => {
  const e = document.activeElement
  return `${e.tagName.toLowerCase()}${e.className ? '.' + String(e.className).split(' ')[0] : ''} ${e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30)}`
})
const tabAte = async (teste, max = 40) => {
  for (let i = 0; i < max; i++) {
    await pagina.keyboard.press('Tab')
    if (await pagina.evaluate(teste)) return true
  }
  return false
}

await pagina.goto(`https://${loja}/password`)
if (await pagina.locator('input[type="password"]').count()) {
  await pagina.fill('input[type="password"]', process.env.LOJA_SENHA)
  await pagina.press('input[type="password"]', 'Enter')
  await pagina.waitForLoadState('load')
}
await pagina.goto(`https://${loja}/?preview_theme_id=${temaId}`, { waitUntil: 'load' })
await pagina.evaluate(() => document.querySelector('#PBarNextFrameWrapper, #preview-bar-iframe')?.remove())
await pagina.evaluate(() => document.activeElement?.blur())

await pagina.keyboard.press('Tab')
ok((await focado()).includes('pular-link'), 'primeiro Tab cai no "Pular para o conteúdo"')
ok(await tabAte(() => document.activeElement.matches('.cabecalho__abrir-menu')), 'Tab chega no botão do menu')
await pagina.keyboard.press('Enter')
ok(await pagina.locator('[data-gaveta]').evaluate((d) => d.open), 'Enter abre a gaveta do menu')
await pagina.keyboard.press('Tab')
ok((await focado()).includes('gaveta__link'), 'Tab entra nos links da gaveta')
await pagina.keyboard.press('Escape')
ok(!(await pagina.locator('[data-gaveta]').evaluate((d) => d.open)), 'Esc fecha a gaveta')
ok(await pagina.evaluate(() => document.activeElement.matches('.cabecalho__abrir-menu')), 'o foco volta para o botão do menu')

await pagina.goto(`https://${loja}/products/${handle}?preview_theme_id=${temaId}`, { waitUntil: 'load' })
await pagina.evaluate(() => document.querySelector('#PBarNextFrameWrapper, #preview-bar-iframe')?.remove())
ok(await tabAte(() => document.activeElement.matches('[data-opcao] input')), 'Tab chega nas opções do produto')
await pagina.keyboard.press('ArrowRight')
ok(await pagina.evaluate(() => document.querySelector('[data-opcao] input:checked') !== document.querySelector('[data-opcao] input')), 'seta troca a opção')
ok(await tabAte(() => document.activeElement.matches('[data-botao-comprar]')), 'Tab chega no botão de comprar')
await pagina.keyboard.press('Enter')
await pagina.locator('[data-aviso-carrinho]:not([hidden])').waitFor({ timeout: 10000 })
ok(true, 'Enter adiciona ao carrinho')

await pagina.goto(`https://${loja}/cart?preview_theme_id=${temaId}`, { waitUntil: 'load' })
await pagina.evaluate(() => document.querySelector('#PBarNextFrameWrapper, #preview-bar-iframe')?.remove())
ok(await tabAte(() => document.activeElement.matches('.item-carrinho [data-quantidade-passo="1"]')), 'Tab chega no + do carrinho')
const totalAntes = await pagina.locator('.carrinho__total').innerText()
await pagina.keyboard.press('Enter')
await pagina.waitForFunction((t) => document.querySelector('.carrinho__total')?.innerText !== t, totalAntes, { timeout: 10000 })
ok(true, 'Enter no + muda o total')
ok(await tabAte(() => document.activeElement.matches('.item-carrinho__remover')), 'Tab chega no "Remover"')
await Promise.all([pagina.waitForNavigation(), pagina.keyboard.press('Enter')])
ok(await pagina.locator('.carrinho__vazio').count() === 1, 'Enter no "Remover" esvazia o carrinho')
ok(await tabAte(() => document.activeElement.matches('.carrinho__vazio a')), 'Tab chega no "Continuar comprando"')

await navegador.close()
console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
