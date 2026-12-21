// Testes das duas checagens do tema (RF-034, RF-036). Rodar: node --test scripts/testes/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'

const aqui = dirname(fileURLToPath(import.meta.url))
const rodar = (script, exemplo) =>
  spawnSync(process.execPath, [join(aqui, '..', script), join(aqui, 'exemplos', exemplo)], { encoding: 'utf8' })

test('sem-html-livre acusa "type": "html" com o nome do arquivo', () => {
  const r = rodar('checar-sem-html-livre.mjs', 'com-html')
  assert.equal(r.status, 1)
  assert.match(r.stderr, /sections\/livre\.liquid/)
  assert.match(r.stderr, /type "html"/)
})

test('sem-html-livre acusa "type": "liquid" dentro de bloco', () => {
  const r = rodar('checar-sem-html-livre.mjs', 'com-liquid')
  assert.equal(r.status, 1)
  assert.match(r.stderr, /sections\/bloco-livre\.liquid/)
  assert.match(r.stderr, /blocks\[0\]/)
})

test('sem-html-livre passa seção só com campos (texto "html" no default não conta)', () => {
  const r = rodar('checar-sem-html-livre.mjs', 'limpo')
  assert.equal(r.status, 0, r.stderr)
})

test('cores-fixas acusa #333 e rgb() num .css de assets, com arquivo:linha', () => {
  const r = rodar('checar-cores-fixas.mjs', 'cor-fixa')
  assert.equal(r.status, 1)
  assert.match(r.stderr, /assets\/tema\.css:1: cor fixa #333/)
  assert.match(r.stderr, /rgb\(1/)
})

test('cores-fixas aceita var(--...), entidade HTML e cor dentro de config/', () => {
  const r = rodar('checar-cores-fixas.mjs', 'cor-ok')
  assert.equal(r.status, 0, r.stderr)
})
