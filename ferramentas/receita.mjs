// Receita do Tema Ascendly -> arquivos do tema (contrato em 04-contratos.md, RF-030, RF-031).
// Função pura, sem dependência: o Ascendly copia este arquivo para src/modules/lancador/lib/receita-tema.mjs
// e fixa a versão do tema no cabeçalho. A mesma entrada dá sempre a mesma saída.
//
//   receitaParaArquivos(receita, { pares, colecoes }) -> {
//     'config/settings_data.json', 'templates/index.json',
//     'sections/header-group.json', 'sections/footer-group.json',
//     'templates/product.json', 'templates/collection.json'         (texto JSON de cada arquivo)
//   }
//   validarReceita(receita, { pares, colecoes }) -> lista de erros em português ([] = válida)
//
// pares: o conteúdo de pares-fontes.json desta release. colecoes: handles das coleções do lançamento.

export const VERSAO_RECEITA = 1

export const ICONES_BENEFICIO = [
  'caminhao', 'cadeado', 'troca', 'cartao', 'pix', 'presente', 'folha',
  'estrela', 'coracao', 'conversa', 'relogio', 'escudo', 'pacote', 'medalha',
]
export const ICONES_GARANTIA = ['escudo', 'troca', 'medalha', 'cadeado', 'coracao']
export const TIPOS_INICIO = [
  'banner', 'vitrine', 'grade_colecoes', 'beneficios', 'produto_destaque',
  'faq', 'garantia', 'texto_imagem', 'newsletter',
]
const CAMPOS_EMPRESA = ['nome', 'cnpj', 'endereco', 'email', 'telefone']
const CORES = ['fundo', 'texto', 'destaque', 'destaque_texto', 'apoio']
const SECAO_DO_TIPO = {
  banner: 'banner',
  vitrine: 'vitrine-colecao',
  grade_colecoes: 'grade-colecoes',
  beneficios: 'beneficios',
  produto_destaque: 'produto-destaque',
  faq: 'faq',
  garantia: 'garantia',
  texto_imagem: 'texto-imagem',
  newsletter: 'newsletter',
}

export class ErroReceita extends Error {
  constructor(erros) {
    super(`Receita inválida:\n- ${erros.join('\n- ')}`)
    this.name = 'ErroReceita'
    this.erros = erros
  }
}

/* ---------------- validação ---------------- */

const ehTexto = (v) => typeof v === 'string' && v.trim() !== ''
const ehHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)
const ehImagem = (v) => typeof v === 'string' && /^shopify:\/\/shop_images\/[^/\s]+$/.test(v)
const ehLink = (v) => typeof v === 'string' && /^(\/[^\s]*|https:\/\/[^\s]+)$/.test(v)
const ehHandle = (v) => typeof v === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)

function luminancia(hex) {
  const canal = (i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5)
}
export function contraste(a, b) {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

function colecaoDoLink(link) {
  const m = typeof link === 'string' && link.match(/^\/collections\/([^/?#]+)/)
  return m && m[1] !== 'all' ? m[1] : null
}

export function validarReceita(receita, { pares, colecoes = [] } = {}) {
  const erros = []
  const erro = (onde, msg) => erros.push(`${onde}: ${msg}`)
  if (!receita || typeof receita !== 'object') return ['receita: não é um objeto']
  const conhecidas = new Set(colecoes)
  const conferirColecao = (onde, handle) => {
    if (!ehHandle(handle)) erro(onde, `"${handle}" não é um handle de coleção`)
    else if (!conhecidas.has(handle)) erro(onde, `a coleção "${handle}" não existe neste lançamento`)
  }
  const conferirLink = (onde, link) => {
    if (link === undefined || link === '') return
    if (!ehLink(link)) return erro(onde, 'link tem de começar com / ou https://')
    const c = colecaoDoLink(link)
    if (c) conferirColecao(onde, c)
  }

  if (receita.versao !== VERSAO_RECEITA) erro('versao', `tem de ser ${VERSAO_RECEITA}`)
  if (!ehTexto(receita.tema_versao)) erro('tema_versao', 'faltando')

  const id = receita.identidade
  if (!id || typeof id !== 'object') {
    erro('identidade', 'faltando')
  } else {
    const cores = id.cores || {}
    for (const c of CORES) if (!ehHex(cores[c])) erro(`identidade.cores.${c}`, 'tem de ser cor no formato #RRGGBB')
    if (CORES.every((c) => ehHex(cores[c]))) {
      const t = contraste(cores.texto, cores.fundo)
      if (t < 4.5) erro('identidade.cores', `texto sobre fundo com contraste ${t.toFixed(2)}; o mínimo é 4.5`)
      const d = contraste(cores.destaque_texto, cores.destaque)
      if (d < 4.5) erro('identidade.cores', `texto do botão sobre o destaque com contraste ${d.toFixed(2)}; o mínimo é 4.5`)
      const a = contraste(cores.texto, cores.apoio)
      if (a < 4.5) erro('identidade.cores', `texto sobre a cor de apoio com contraste ${a.toFixed(2)}; o mínimo é 4.5`)
    }
    const listaPares = pares?.pares || []
    if (!listaPares.some((p) => p.id === id.par_fontes)) erro('identidade.par_fontes', `"${id.par_fontes}" não está em pares-fontes.json`)
    if (id.logo !== undefined && !ehImagem(id.logo)) erro('identidade.logo', 'tem de ser shopify://shop_images/<arquivo>')
    if (id.favicon !== undefined && !ehImagem(id.favicon)) erro('identidade.favicon', 'tem de ser shopify://shop_images/<arquivo>')
  }

  if (receita.aviso !== undefined) {
    if (!ehTexto(receita.aviso?.texto)) erro('aviso.texto', 'faltando')
    else if (receita.aviso.texto.length > 120) erro('aviso.texto', 'passa de 120 caracteres')
    conferirLink('aviso.link', receita.aviso?.link)
  }

  const conferirVantagens = (onde, lista, maximo) => {
    if (lista === undefined) return
    if (!Array.isArray(lista) || lista.length > maximo) return erro(onde, `tem de ser uma lista de até ${maximo} textos`)
    lista.forEach((v, j) => { if (!ehTexto(v) || /[\r\n]/.test(v)) erro(`${onde}[${j}]`, 'tem de ser um texto de uma linha só') })
  }

  const inicio = receita.inicio
  if (!Array.isArray(inicio)) {
    erro('inicio', 'tem de ser uma lista de seções')
  } else {
    if (inicio.length < 3 || inicio.length > 9) erro('inicio', `tem ${inicio.length} seções; o permitido é de 3 a 9`)
    inicio.forEach((s, i) => {
      const onde = `inicio[${i}]`
      if (s?.tipo === 'depoimentos') return erro(onde, 'depoimentos nunca vêm do lançador (só depoimento real, posto à mão)')
      if (!TIPOS_INICIO.includes(s?.tipo)) return erro(onde, `tipo "${s?.tipo}" não existe`)
      switch (s.tipo) {
        case 'banner':
          if (!ehTexto(s.titulo)) erro(`${onde}.titulo`, 'faltando')
          if (s.imagem !== undefined && !ehImagem(s.imagem)) erro(`${onde}.imagem`, 'tem de ser shopify://shop_images/<arquivo>')
          if (s.imagem_celular !== undefined && !ehImagem(s.imagem_celular)) erro(`${onde}.imagem_celular`, 'tem de ser shopify://shop_images/<arquivo>')
          if (ehTexto(s.botao_texto) !== ehTexto(s.botao_link)) erro(`${onde}.botao_link`, 'botão precisa de texto e link juntos')
          conferirLink(`${onde}.botao_link`, s.botao_link)
          conferirVantagens(`${onde}.vantagens`, s.vantagens, 3)
          if (s.produto !== undefined && !ehHandle(s.produto)) erro(`${onde}.produto`, 'tem de ser o handle do produto')
          break
        case 'vitrine':
          conferirColecao(`${onde}.colecao`, s.colecao)
          if (s.quantidade !== undefined && !(Number.isInteger(s.quantidade) && s.quantidade >= 4 && s.quantidade <= 12)) {
            erro(`${onde}.quantidade`, 'tem de ser de 4 a 12')
          }
          break
        case 'grade_colecoes':
          if (!Array.isArray(s.colecoes) || s.colecoes.length < 2 || s.colecoes.length > 6) erro(`${onde}.colecoes`, 'tem de ter de 2 a 6 coleções')
          else s.colecoes.forEach((c, j) => conferirColecao(`${onde}.colecoes[${j}]`, c))
          break
        case 'beneficios':
          if (!Array.isArray(s.itens) || s.itens.length < 3 || s.itens.length > 4) erro(`${onde}.itens`, 'tem de ter 3 ou 4 benefícios')
          else s.itens.forEach((it, j) => {
            if (!ICONES_BENEFICIO.includes(it?.icone)) erro(`${onde}.itens[${j}].icone`, `"${it?.icone}" não está na lista de ícones`)
            if (!ehTexto(it?.titulo)) erro(`${onde}.itens[${j}].titulo`, 'faltando')
          })
          break
        case 'produto_destaque':
          if (!ehHandle(s.produto)) erro(`${onde}.produto`, 'tem de ser o handle do produto')
          break
        case 'faq':
          if (!Array.isArray(s.perguntas) || s.perguntas.length < 3 || s.perguntas.length > 10) erro(`${onde}.perguntas`, 'tem de ter de 3 a 10 perguntas')
          else s.perguntas.forEach((p, j) => {
            if (!ehTexto(p?.pergunta)) erro(`${onde}.perguntas[${j}].pergunta`, 'faltando')
            if (!ehTexto(p?.resposta)) erro(`${onde}.perguntas[${j}].resposta`, 'faltando')
          })
          break
        case 'garantia':
          if (!ehTexto(s.titulo)) erro(`${onde}.titulo`, 'faltando')
          if (!ehTexto(s.texto)) erro(`${onde}.texto`, 'faltando')
          if (s.icone !== undefined && !ICONES_GARANTIA.includes(s.icone)) erro(`${onde}.icone`, `"${s.icone}" não está na lista`)
          conferirLink(`${onde}.link`, s.link)
          break
        case 'texto_imagem':
          if (!ehTexto(s.titulo)) erro(`${onde}.titulo`, 'faltando')
          if (!ehTexto(s.texto)) erro(`${onde}.texto`, 'faltando')
          if (s.imagem !== undefined && !ehImagem(s.imagem)) erro(`${onde}.imagem`, 'tem de ser shopify://shop_images/<arquivo>')
          if (s.lado !== undefined && !['esquerda', 'direita'].includes(s.lado)) erro(`${onde}.lado`, 'tem de ser esquerda ou direita')
          conferirLink(`${onde}.botao_link`, s.botao_link)
          conferirVantagens(`${onde}.vantagens`, s.vantagens, 6)
          break
        case 'newsletter':
          if (!ehTexto(s.titulo)) erro(`${onde}.titulo`, 'faltando')
          break
      }
    })
  }

  if (receita.rodape !== undefined && typeof receita.rodape !== 'object') erro('rodape', 'tem de ser um objeto')
  const empresa = receita.rodape?.empresa
  if (empresa !== undefined) {
    if (!empresa || typeof empresa !== 'object') erro('rodape.empresa', 'tem de ser um objeto')
    else for (const [campo, valor] of Object.entries(empresa)) {
      if (!CAMPOS_EMPRESA.includes(campo)) erro(`rodape.empresa.${campo}`, 'campo não existe')
      else if (!ehTexto(valor)) erro(`rodape.empresa.${campo}`, 'tem de ser texto; sem o dado, deixe o campo fora')
      else if (/\[[^\]]*\]/.test(valor)) erro(`rodape.empresa.${campo}`, 'ainda está com o texto de preencher')
    }
  }
  return erros
}

/* ---------------- conversão ---------------- */

const escaparHtml = (t) =>
  String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Texto simples -> richtext da Shopify: cada bloco separado por linha em branco vira um <p>.
export function paraRichtext(texto) {
  if (!ehTexto(texto)) return ''
  return String(texto)
    .trim()
    .split(/\n\s*\n/)
    .map((p) => `<p>${escaparHtml(p.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

// Link da receita -> valor de campo "url" do tema.
export function paraUrl(link) {
  if (!ehTexto(link)) return ''
  const m = link.match(/^\/(collections|products|pages|blogs)\/([^/?#]+)$/)
  if (m && !(m[1] === 'collections' && m[2] === 'all')) return `shopify://${m[1]}/${m[2]}`
  return link
}

const json = (obj) => `${JSON.stringify(obj, null, 2)}\n`

// Uma linha por item, como os campos de lista do tema esperam.
const emLinhas = (itens) => itens.map((t) => t.trim()).join('\n')

function secaoDoInicio(s, contexto) {
  const tipo = SECAO_DO_TIPO[s.tipo]
  switch (s.tipo) {
    case 'banner':
      return {
        type: tipo,
        settings: {
          titulo: s.titulo,
          subtitulo: s.subtitulo ?? '',
          botao_texto: s.botao_texto ?? '',
          botao_link: paraUrl(s.botao_link),
          ...(s.imagem ? { imagem: s.imagem } : {}),
          ...(s.imagem_celular ? { imagem_celular: s.imagem_celular } : {}),
          vantagens: emLinhas(s.vantagens ?? contexto.titulos.slice(0, 3)),
          ...(s.produto ? { produto: s.produto } : {}),
          ...(contexto.colecao ? { colecao_produto: contexto.colecao } : {}),
          altura: 'grande',
          alinhamento: 'esquerda',
          escurecer: 40,
        },
      }
    case 'vitrine':
      return {
        type: tipo,
        settings: {
          titulo: s.titulo ?? '',
          colecao: s.colecao,
          quantidade: s.quantidade ?? 8,
          colunas: '4',
          mostrar_link: true,
          link_texto: 'Ver todos',
          fundo: 'normal',
        },
      }
    case 'grade_colecoes': {
      const blocos = {}
      s.colecoes.forEach((c, i) => { blocos[`colecao_${i + 1}`] = { type: 'colecao', settings: { colecao: c } } })
      return {
        type: tipo,
        blocks: blocos,
        block_order: Object.keys(blocos),
        settings: { titulo: s.titulo ?? '', link_texto: 'Ver todas', formato: 'retrato', fundo: 'normal' },
      }
    }
    case 'beneficios': {
      const blocos = {}
      s.itens.forEach((it, i) => {
        blocos[`beneficio_${i + 1}`] = { type: 'beneficio', settings: { icone: it.icone, titulo: it.titulo, texto: it.texto ?? '' } }
      })
      return {
        type: tipo,
        blocks: blocos,
        block_order: Object.keys(blocos),
        settings: { titulo: s.titulo ?? '', alinhamento: 'centro', fundo: 'apoio' },
      }
    }
    case 'produto_destaque':
      return { type: tipo, settings: { sobretitulo: s.sobretitulo ?? 'Destaque', produto: s.produto, fundo: 'normal' } }
    case 'faq': {
      const blocos = {}
      s.perguntas.forEach((p, i) => {
        blocos[`pergunta_${i + 1}`] = { type: 'pergunta', settings: { pergunta: p.pergunta, resposta: paraRichtext(p.resposta) } }
      })
      return {
        type: tipo,
        blocks: blocos,
        block_order: Object.keys(blocos),
        settings: { titulo: s.titulo ?? 'Perguntas frequentes', texto: paraRichtext(s.texto), fundo: 'normal' },
      }
    }
    case 'garantia':
      return {
        type: tipo,
        settings: {
          titulo: s.titulo,
          texto: paraRichtext(s.texto),
          icone: s.icone ?? 'escudo',
          link_texto: ehTexto(s.link) ? s.link_texto ?? 'Ler a política de troca' : '',
          link: paraUrl(s.link),
          fundo: 'apoio',
        },
      }
    case 'texto_imagem':
      return {
        type: tipo,
        settings: {
          ...(s.imagem ? { imagem: s.imagem } : {}),
          formato: 'retrato',
          lado: s.lado ?? 'esquerda',
          titulo: s.titulo,
          texto: paraRichtext(s.texto),
          vantagens: emLinhas(s.vantagens ?? []),
          botao_texto: s.botao_texto ?? '',
          botao_link: paraUrl(s.botao_link),
          fundo: 'normal',
        },
      }
    case 'newsletter':
      return { type: tipo, settings: { titulo: s.titulo, texto: paraRichtext(s.texto), fundo: 'apoio' } }
  }
}

const comFormato = (secao, formato) => ({ ...secao, settings: { ...secao.settings, formato } })

export function receitaParaArquivos(receita, opcoes = {}) {
  const erros = validarReceita(receita, opcoes)
  if (erros.length) throw new ErroReceita(erros)

  const { identidade } = receita
  const par = opcoes.pares.pares.find((p) => p.id === identidade.par_fontes)

  const settingsData = {
    current: {
      cor_fundo: identidade.cores.fundo,
      cor_texto: identidade.cores.texto,
      cor_destaque: identidade.cores.destaque,
      cor_destaque_texto: identidade.cores.destaque_texto,
      cor_apoio: identidade.cores.apoio,
      fonte_titulo: par.titulo.handle,
      fonte_texto: par.texto.handle,
      ...(identidade.logo ? { logo: identidade.logo } : {}),
      ...(identidade.favicon ? { favicon: identidade.favicon } : {}),
    },
  }

  // Os benefícios e as perguntas da inicial também servem à página de produto e à de coleção.
  // Nada novo é prometido: só se repete o que a própria receita diz.
  const beneficios = receita.inicio.find((s) => s.tipo === 'beneficios')
  const faq = receita.inicio.find((s) => s.tipo === 'faq')
  const contexto = {
    titulos: (beneficios?.itens ?? []).map((it) => it.titulo),
    colecao: receita.inicio.find((s) => s.tipo === 'vitrine')?.colecao,
  }

  const secoes = {}
  const ordem = []
  receita.inicio.forEach((s, i) => {
    const chave = `${s.tipo}_${i + 1}`
    secoes[chave] = secaoDoInicio(s, contexto)
    ordem.push(chave)
  })

  const cabecalho = {
    type: 'header',
    name: 'Cabeçalho',
    sections: {
      ...(receita.aviso ? { aviso: { type: 'faixa-aviso', settings: { texto: receita.aviso.texto, link: paraUrl(receita.aviso.link) } } } : {}),
      cabecalho: { type: 'cabecalho', settings: { menu: 'main-menu', mostrar_busca: true, fixo: true } },
    },
    order: receita.aviso ? ['aviso', 'cabecalho'] : ['cabecalho'],
  }

  const rodape = {
    type: 'footer',
    name: 'Rodapé',
    sections: {
      rodape: {
        type: 'rodape',
        settings: {
          texto: paraRichtext(receita.rodape?.texto),
          menu: 'footer',
          ...Object.fromEntries(CAMPOS_EMPRESA.filter((c) => receita.rodape?.empresa?.[c]).map((c) => [`empresa_${c}`, receita.rodape.empresa[c]])),
          mostrar_pagamentos: receita.rodape?.mostrar_pagamentos ?? true,
        },
      },
    },
    order: ['rodape'],
  }

  const selos = emLinhas(contexto.titulos)
  const secoesProduto = {
    main: { type: 'main-produto', settings: { selos_texto: selos } },
    ...(beneficios ? { beneficios: comFormato(secaoDoInicio(beneficios, contexto), 'blocos') } : {}),
    ...(faq ? { perguntas: secaoDoInicio(faq, contexto) } : {}),
    fechamento: { type: 'produto-fechamento', settings: {} },
    relacionados: { type: 'produtos-relacionados', settings: {} },
  }
  const secoesColecao = {
    main: { type: 'main-colecao', settings: { selos_texto: selos } },
    ...(beneficios ? { beneficios: secaoDoInicio(beneficios, contexto) } : {}),
  }

  return {
    'config/settings_data.json': json(settingsData),
    'templates/index.json': json({ sections: secoes, order: ordem }),
    'sections/header-group.json': json(cabecalho),
    'sections/footer-group.json': json(rodape),
    'templates/product.json': json({ sections: secoesProduto, order: Object.keys(secoesProduto) }),
    'templates/collection.json': json({ sections: secoesColecao, order: Object.keys(secoesColecao) }),
  }
}
