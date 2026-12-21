#!/usr/bin/env node
// Prints do tema na loja de desenvolvimento, em 1440 px e 390 px, com o Chrome instalado.
// Uso: SHOP_DOMAIN=... LOJA_SENHA=... node scripts/fotos.mjs <id do tema> [caminho ...]
// Saída: fotos/<largura>-<caminho>.png e, no console, os erros de JS de cada página.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const [temaId, ...caminhos] = process.argv.slice(2)
const loja = process.env.SHOP_DOMAIN
const senha = process.env.LOJA_SENHA
if (!temaId || !loja) {
  console.error('uso: SHOP_DOMAIN=... LOJA_SENHA=... node scripts/fotos.mjs <id do tema> [caminho ...]')
  process.exit(2)
}
const paginas = caminhos.length ? caminhos : ['/']
const larguras = (process.env.LARGURAS || '1440,390').split(',').map(Number)
mkdirSync('fotos', { recursive: true })

const navegador = await chromium.launch({ channel: 'chrome', headless: true })
let falhas = 0
for (const largura of larguras) {
  const contexto = await navegador.newContext({
    viewport: { width: largura, height: largura < 600 ? 844 : 900 },
    deviceScaleFactor: 1,
    isMobile: largura < 600,
    hasTouch: largura < 600,
  })
  const pagina = await contexto.newPage()
  const erros = []
  pagina.on('pageerror', (e) => erros.push(e.message))
  pagina.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text()) })
  pagina.on('response', (r) => { if (r.status() >= 400) erros.push(`${r.status()} ${r.url().split('?')[0]}`) })

  if (senha) {
    await pagina.goto(`https://${loja}/password`, { waitUntil: 'domcontentloaded' })
    const campo = pagina.locator('input[type="password"]')
    if (await campo.count()) {
      await campo.first().fill(senha)
      await campo.first().press('Enter')
      await pagina.waitForLoadState('domcontentloaded')
    }
  }

  for (const caminho of paginas) {
    erros.length = 0
    const url = new URL(caminho, `https://${loja}`)
    url.searchParams.set('preview_theme_id', temaId)
    const resposta = await pagina.goto(url.toString(), { waitUntil: 'load' })
    await pagina.waitForTimeout(1500)
    await pagina.evaluate(() => document.querySelector('#preview-bar-iframe')?.remove())
    await pagina.addStyleTag({ content: '#preview-bar-iframe, #PBarNextFrameWrapper { display: none !important; }' })
    const nome = `fotos/${largura}-${caminho.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'inicio'}.png`
    await pagina.screenshot({ path: nome, fullPage: true })
    const status = resposta?.status()
    const proprios = erros.filter((e) => !/shopify|monorail|web-pixels|trekkie|preview/i.test(e))
    if (status >= 400 || proprios.length) falhas++
    console.log(`${largura}px ${caminho} -> ${status} ${nome}${proprios.length ? `\n  erros: ${proprios.join(' | ')}` : ''}`)
  }
  await contexto.close()
}
await navegador.close()
process.exit(falhas ? 1 : 0)
