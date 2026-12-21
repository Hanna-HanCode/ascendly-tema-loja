#!/usr/bin/env node
// RF-034: nenhuma seção ou bloco do tema pode ter campo de HTML livre ou de Liquid livre.
// Uso: node scripts/checar-sem-html-livre.mjs [pasta do tema]   (padrão: a raiz do repositório)
// Sai com código 1 e lista os arquivos quando acha "type": "html" ou "type": "liquid" num {% schema %}.
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const TIPOS_PROIBIDOS = new Set(['html', 'liquid'])
const PASTAS = ['sections', 'blocks']

const raiz = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..'))

function lerSchema(texto) {
  const m = texto.match(/\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/)
  return m ? m[1] : null
}

// Percorre o schema inteiro (settings da seção, settings de cada bloco, presets)
// e devolve o caminho de cada campo proibido.
function procurarProibidos(no, caminho, achados) {
  if (Array.isArray(no)) {
    no.forEach((item, i) => procurarProibidos(item, `${caminho}[${i}]`, achados))
    return
  }
  if (no && typeof no === 'object') {
    if (typeof no.type === 'string' && TIPOS_PROIBIDOS.has(no.type) && 'id' in no) {
      achados.push(`${caminho} (id "${no.id}", type "${no.type}")`)
    }
    for (const [chave, valor] of Object.entries(no)) procurarProibidos(valor, `${caminho}.${chave}`, achados)
  }
}

const erros = []
let arquivos = 0
for (const pasta of PASTAS) {
  const dir = join(raiz, pasta)
  if (!existsSync(dir)) continue
  for (const nome of readdirSync(dir).filter(n => n.endsWith('.liquid')).sort()) {
    arquivos++
    const arquivo = join(dir, nome)
    const rel = relative(raiz, arquivo).replaceAll('\\', '/')
    const bruto = lerSchema(readFileSync(arquivo, 'utf8'))
    if (bruto === null) continue
    let schema
    try {
      schema = JSON.parse(bruto)
    } catch (e) {
      erros.push(`${rel}: schema não é JSON válido (${e.message})`)
      continue
    }
    const achados = []
    procurarProibidos(schema, 'schema', achados)
    for (const a of achados) erros.push(`${rel}: campo livre proibido em ${a}`)
  }
}

if (erros.length) {
  console.error(`checar-sem-html-livre: ${erros.length} problema(s)`)
  for (const e of erros) console.error(`  ${e}`)
  process.exit(1)
}
console.log(`checar-sem-html-livre: limpo (${arquivos} arquivo(s) em ${PASTAS.join(', ')})`)
