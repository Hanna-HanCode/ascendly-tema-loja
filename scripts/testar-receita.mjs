#!/usr/bin/env node
// Confere o conversor da receita (RF-030, RF-031, RF-061).
// 1. exemplos/receita-velas.json gera exatamente exemplos/saida-velas/ (mesma entrada, mesma saída).
// 2. receitas inválidas são recusadas com a mensagem certa.
// Uso: node scripts/testar-receita.mjs            (confere)
//      node scripts/testar-receita.mjs --atualizar (regrava a saída esperada; só depois de conferir a mudança)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { receitaParaArquivos, validarReceita, paraRichtext, paraUrl, ErroReceita } from '../ferramentas/receita.mjs'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const ler = (p) => readFileSync(join(raiz, p), 'utf8')
const pares = JSON.parse(ler('pares-fontes.json'))
const receita = JSON.parse(ler('exemplos/receita-velas.json'))
const contexto = { pares, colecoes: ['velas-de-soja', 'difusores'] }
const atualizar = process.argv.includes('--atualizar')

let falhas = 0
const ok = (cond, nome, detalhe = '') => {
  if (cond) console.log(`  ok   ${nome}`)
  else { falhas++; console.log(`  FALHA ${nome}${detalhe ? `\n        ${detalhe}` : ''}`) }
}
const copia = () => JSON.parse(JSON.stringify(receita))
const recusa = (mudar, trecho, nome) => {
  const r = copia(); mudar(r)
  const erros = validarReceita(r, contexto)
  let lancou = false
  try { receitaParaArquivos(r, contexto) } catch (e) { lancou = e instanceof ErroReceita }
  ok(lancou && erros.some((e) => e.includes(trecho)), `recusa: ${nome}`, `erros: ${JSON.stringify(erros)}`)
}

console.log('Saída do exemplo')
const saida = receitaParaArquivos(receita, contexto)
const pastaSaida = join(raiz, 'exemplos', 'saida-velas')
if (atualizar) {
  for (const [arquivo, texto] of Object.entries(saida)) {
    mkdirSync(join(pastaSaida, dirname(arquivo)), { recursive: true })
    writeFileSync(join(pastaSaida, arquivo), texto)
  }
  console.log('  saída esperada regravada em exemplos/saida-velas/')
}
for (const [arquivo, texto] of Object.entries(saida)) {
  const esperado = join(pastaSaida, arquivo)
  ok(existsSync(esperado) && readFileSync(esperado, 'utf8') === texto, `${arquivo} igual à saída esperada`)
  let valido = true
  try { JSON.parse(texto) } catch { valido = false }
  ok(valido, `${arquivo} é JSON válido`)
}
ok(JSON.stringify(receitaParaArquivos(copia(), contexto)) === JSON.stringify(saida), 'mesma entrada dá a mesma saída')
const dados = JSON.parse(saida['config/settings_data.json']).current
ok(dados.fonte_titulo === 'playfair_display_n4' && dados.fonte_texto === 'work_sans_n4', 'par de fontes vira os handles da lista')
ok(dados.cor_destaque === '#8A3B12', 'cor de destaque vai para o tema')
const inicio = JSON.parse(saida['templates/index.json'])
ok(inicio.order.length === receita.inicio.length, 'cada seção da receita vira uma seção da inicial')
ok(inicio.sections.banner_1.settings.botao_link === 'shopify://collections/velas-de-soja', 'link de coleção vira shopify://collections/...')
ok(!JSON.stringify(inicio).includes('"type": "html"') && !Object.values(inicio.sections).some((s) => s.type === 'depoimentos'), 'nenhuma seção livre nem depoimento na saída')

console.log('Funções auxiliares')
ok(paraRichtext('a <b>\n\nc') === '<p>a &lt;b&gt;</p><p>c</p>', 'texto vira parágrafos e escapa HTML')
ok(paraUrl('/policies/shipping-policy') === '/policies/shipping-policy', 'link de política fica como está')
ok(paraUrl('/collections/all') === '/collections/all', '/collections/all fica como está')

console.log('Receitas inválidas')
recusa((r) => { r.inicio[2].colecao = 'velas-aromaticas' }, 'não existe neste lançamento', 'coleção inexistente')
recusa((r) => { r.inicio = r.inicio.slice(0, 2) }, 'tem 2 seções', '2 seções')
recusa((r) => { r.inicio.push({ tipo: 'depoimentos', itens: [] }) }, 'depoimentos nunca vêm do lançador', 'depoimentos')
recusa((r) => { r.identidade.par_fontes = 'comic-papyrus' }, 'não está em pares-fontes.json', 'par de fontes fora da lista')
recusa((r) => { r.identidade.cores.destaque_texto = '#A0522D' }, 'texto do botão sobre o destaque', 'contraste baixo no botão')
recusa((r) => { r.inicio[0].botao_link = '/collections/nao-existe' }, 'não existe neste lançamento', 'link para coleção inexistente')
recusa((r) => { r.inicio[3].itens[0].icone = 'foguete' }, 'não está na lista de ícones', 'ícone fora da lista')
recusa((r) => { r.inicio[1].colecoes = ['velas-de-soja'] }, 'de 2 a 6 coleções', 'grade com 1 coleção')

console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
