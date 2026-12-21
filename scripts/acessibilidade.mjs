#!/usr/bin/env node
// Lighthouse de acessibilidade (RNF-003) nas páginas do tema na loja de desenvolvimento.
// Entra pela página de senha no mesmo Chrome e roda só a categoria de acessibilidade.
// Uso: SHOP_DOMAIN=... LOJA_SENHA=... node scripts/acessibilidade.mjs <id do tema> <caminho> [caminho ...]
import { chromium } from 'playwright-core'
import lighthouse from 'lighthouse'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [temaId, ...caminhos] = process.argv.slice(2)
const loja = process.env.SHOP_DOMAIN
const porta = 9333
// Perfil persistente: o cookie da senha fica no contexto padrão, que é o que o Lighthouse usa.
const perfil = mkdtempSync(join(tmpdir(), 'tema-a11y-'))
const contexto = await chromium.launchPersistentContext(perfil, { channel: 'chrome', headless: true, args: [`--remote-debugging-port=${porta}`] })
const navegador = { close: () => contexto.close() }
const pagina = contexto.pages()[0] ?? (await contexto.newPage())
await pagina.goto(`https://${loja}/password`)
if (await pagina.locator('input[type="password"]').count()) {
  await pagina.fill('input[type="password"]', process.env.LOJA_SENHA)
  await pagina.press('input[type="password"]', 'Enter')
  await pagina.waitForLoadState('load')
}
let falhas = 0
for (const caminho of caminhos) {
  const url = new URL(caminho, `https://${loja}`)
  url.searchParams.set('preview_theme_id', temaId)
  const r = await lighthouse(url.toString(), {
    port: porta,
    onlyCategories: ['accessibility'],
    output: 'json',
    logLevel: 'error',
    formFactor: 'mobile',
    disableStorageReset: true,
  })
  const nota = Math.round(r.lhr.categories.accessibility.score * 100)
  const ruins = Object.values(r.lhr.audits).filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode === 'binary')
  if (nota < 95) falhas++
  console.log(`${nota} ${caminho}`)
  for (const a of ruins) {
    const itens = (a.details?.items || []).slice(0, 4).map((i) => i.node?.snippet || i.node?.selector || '').join(' | ')
    console.log(`   - ${a.id}: ${a.title}${itens ? `\n       ${itens}` : ''}`)
  }
}
await navegador.close()
rmSync(perfil, { recursive: true, force: true })
process.exit(falhas ? 1 : 0)
