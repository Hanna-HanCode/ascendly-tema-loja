#!/usr/bin/env node
// RF-036: nenhuma cor fixa fora de config/ e de snippets/variaveis-css.liquid.
// As cores da loja vêm de settings_data.json pelas variáveis CSS; o resto do tema só usa var(--...).
// Uso: node scripts/checar-cores-fixas.mjs [pasta do tema]   (padrão: a raiz do repositório)
// Sai com código 1 e lista arquivo:linha de cada cor hexadecimal, rgb() ou hsl() com números.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { join, relative, resolve, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const PASTAS = ['assets', 'layout', 'sections', 'snippets', 'blocks', 'templates']
const LIBERADOS = new Set(['snippets/variaveis-css.liquid'])
const EXTENSOES = new Set(['.css', '.liquid', '.js', '.json', '.svg'])

// #abc, #abcd, #aabbcc, #aabbccdd; não pega entidade HTML (&#123;) nem âncora colada em palavra.
const HEX = /(?<![&\w])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])/g
// rgb(10, 20, 30) / rgba(...) / hsl(...) com número literal; rgb(var(--x)) passa.
const FUNCAO = /\b(?:rgba?|hsla?)\(\s*\d/g

const raiz = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..'))

function* arquivosDe(dir) {
  for (const nome of readdirSync(dir).sort()) {
    const caminho = join(dir, nome)
    if (statSync(caminho).isDirectory()) yield* arquivosDe(caminho)
    else if (EXTENSOES.has(extname(nome))) yield caminho
  }
}

const erros = []
let vistos = 0
for (const pasta of PASTAS) {
  const dir = join(raiz, pasta)
  if (!existsSync(dir)) continue
  for (const arquivo of arquivosDe(dir)) {
    const rel = relative(raiz, arquivo).replaceAll('\\', '/')
    if (LIBERADOS.has(rel)) continue
    vistos++
    readFileSync(arquivo, 'utf8').split(/\r?\n/).forEach((linha, i) => {
      const achados = [...(linha.match(HEX) ?? []), ...(linha.match(FUNCAO) ?? []).map(f => f + '…)')]
      for (const a of achados) erros.push(`${rel}:${i + 1}: cor fixa ${a}`)
    })
  }
}

if (erros.length) {
  console.error(`checar-cores-fixas: ${erros.length} cor(es) fixa(s). Use var(--cor-...) de snippets/variaveis-css.liquid.`)
  for (const e of erros) console.error(`  ${e}`)
  process.exit(1)
}
console.log(`checar-cores-fixas: limpo (${vistos} arquivo(s))`)
