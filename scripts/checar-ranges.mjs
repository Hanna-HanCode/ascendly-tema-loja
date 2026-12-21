#!/usr/bin/env node
// O `shopify theme check` não pega, mas a Shopify recusa na subida: campo "range" precisa de
// pelo menos 3 passos, no máximo 101, e o padrão tem de cair num passo.
// Uso: node scripts/checar-ranges.mjs [pasta do tema]
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..'))
const erros = []

function conferir(campo, onde) {
  if (!campo || campo.type !== 'range') return
  const { id, min, max, step = 1 } = campo
  const passos = (max - min) / step
  if (!Number.isInteger(passos)) erros.push(`${onde}: "${id}" (max - min) não é múltiplo do step`)
  else if (passos < 3) erros.push(`${onde}: "${id}" tem ${passos} passo(s); a Shopify pede pelo menos 3`)
  else if (passos > 101) erros.push(`${onde}: "${id}" tem ${passos} passos; a Shopify aceita até 101`)
  if (campo.default !== undefined && !Number.isInteger((campo.default - min) / step)) {
    erros.push(`${onde}: "${id}" padrão ${campo.default} não cai num passo (${min} + n x ${step})`)
  }
  if (campo.default !== undefined && (campo.default < min || campo.default > max)) {
    erros.push(`${onde}: "${id}" padrão ${campo.default} fora de ${min} a ${max}`)
  }
}

function percorrer(no, onde) {
  if (Array.isArray(no)) return no.forEach((n) => percorrer(n, onde))
  if (no && typeof no === 'object') {
    conferir(no, onde)
    Object.values(no).forEach((v) => percorrer(v, onde))
  }
}

const arquivoSchema = join(raiz, 'config', 'settings_schema.json')
if (existsSync(arquivoSchema)) percorrer(JSON.parse(readFileSync(arquivoSchema, 'utf8')), 'config/settings_schema.json')

for (const pasta of ['sections', 'blocks']) {
  const dir = join(raiz, pasta)
  if (!existsSync(dir)) continue
  for (const nome of readdirSync(dir).filter((n) => n.endsWith('.liquid'))) {
    const texto = readFileSync(join(dir, nome), 'utf8')
    const m = texto.match(/\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/)
    if (!m) continue
    const rel = relative(raiz, join(dir, nome)).replaceAll('\\', '/')
    try { percorrer(JSON.parse(m[1]), rel) } catch (e) { erros.push(`${rel}: schema não é JSON válido (${e.message})`) }
  }
}

if (erros.length) {
  console.error(`checar-ranges: ${erros.length} problema(s)`)
  erros.forEach((e) => console.error(`  ${e}`))
  process.exit(1)
}
console.log('checar-ranges: limpo')
