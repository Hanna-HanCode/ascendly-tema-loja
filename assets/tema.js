/* Tema Ascendly: comportamento mínimo. Tudo funciona sem JS (formulários comuns);
   o JS só melhora: altura do cabeçalho, menus, galeria, variantes, quantidade e carrinho sem recarregar. */
(() => {
  const raiz = document.documentElement;

  /* Altura do cabeçalho para a gaveta do celular e o scroll das âncoras */
  const secaoCabecalho = document.querySelector('.secao-cabecalho');
  const medirCabecalho = () => {
    if (!secaoCabecalho) return;
    const base = secaoCabecalho.getBoundingClientRect().bottom;
    raiz.style.setProperty('--altura-cabecalho', `${Math.max(0, Math.round(base))}px`);
  };
  medirCabecalho();
  window.addEventListener('resize', medirCabecalho, { passive: true });
  window.addEventListener('scroll', medirCabecalho, { passive: true });

  /* Menu do computador numa linha só: o que não cabe vai para "Mais" */
  document.querySelectorAll('[data-nav]').forEach((nav) => {
    const lista = nav.querySelector('[data-nav-lista]');
    const mais = nav.querySelector('[data-nav-mais]');
    const sobra = nav.querySelector('[data-nav-sobra]');
    const itens = [...lista.children].filter((li) => li !== mais);
    let larguraAnterior = 0;
    const ajustar = () => {
      if (!lista.clientWidth) return;
      if (sobra.contains(document.activeElement)) return;
      itens.forEach((li) => lista.insertBefore(li, mais));
      mais.hidden = true;
      if (lista.scrollWidth <= lista.clientWidth) return;
      mais.hidden = false;
      for (let i = itens.length - 1; i > 0 && lista.scrollWidth > lista.clientWidth; i--) sobra.prepend(itens[i]);
    };
    const medir = () => {
      nav.classList.add('cabecalho__nav--medindo');
      ajustar();
      nav.classList.remove('cabecalho__nav--medindo');
      medirCabecalho();
    };
    medir();
    document.fonts?.ready.then(medir);
    window.addEventListener('resize', () => {
      if (window.innerWidth === larguraAnterior) return;
      larguraAnterior = window.innerWidth;
      medir();
    }, { passive: true });
  });

  /* Descrição comprida: mostra o começo e um botão. Sem JS, aparece inteira */
  document.querySelectorAll('[data-recolher]').forEach((texto) => {
    const botao = texto.parentElement.querySelector('[data-recolher-botao]');
    if (!botao) return;
    const mudar = (aberta) => {
      texto.classList.toggle('produto-descricao--recolhida', !aberta);
      botao.setAttribute('aria-expanded', String(aberta));
      botao.textContent = aberta ? botao.dataset.menos : botao.dataset.mais;
    };
    // As fotos da descrição carregam aos poucos: mede de novo até passar do limite.
    const observar = new ResizeObserver(() => {
      if (texto.scrollHeight < 1100) return;
      observar.disconnect();
      botao.hidden = false;
      mudar(texto.contains(document.activeElement));
    });
    observar.observe(texto);
    botao.addEventListener('click', () => mudar(botao.getAttribute('aria-expanded') !== 'true'));
    texto.addEventListener('focusin', () => { if (!botao.hidden) mudar(true); });
  });

  /* Menus em <details>: fecha ao clicar fora e com Esc; a gaveta trava o scroll da página */
  const fecharDetalhes = (excecao) => {
    document.querySelectorAll('[data-submenu][open], [data-gaveta][open]').forEach((d) => {
      if (d !== excecao && !d.contains(excecao)) d.removeAttribute('open');
    });
  };
  document.addEventListener('click', (e) => {
    const dentro = e.target.closest('[data-submenu], [data-gaveta]');
    fecharDetalhes(dentro);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const aberto = document.querySelector('[data-submenu][open], [data-gaveta][open]');
    if (aberto) {
      aberto.removeAttribute('open');
      aberto.querySelector('summary')?.focus();
    }
  });
  document.querySelectorAll('[data-gaveta]').forEach((gaveta) => {
    gaveta.addEventListener('toggle', () => {
      medirCabecalho();
      document.body.style.overflow = gaveta.open ? 'hidden' : '';
    });
  });

  /* Quantidade (+ e -) */
  document.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-quantidade-passo]');
    if (!botao) return;
    const campo = botao.closest('.quantidade')?.querySelector('input');
    if (!campo) return;
    const minimo = Number(campo.min || 0);
    const novo = Math.max(minimo, Number(campo.value || 0) + Number(botao.dataset.quantidadePasso));
    campo.value = novo;
    campo.dispatchEvent(new Event('change', { bubbles: true }));
  });

  /* Contador e aviso do carrinho */
  const contador = document.querySelector('[data-contador-carrinho]');
  const avisoCarrinho = document.querySelector('[data-aviso-carrinho]');
  let tempoAviso;
  const atualizarContador = (quantidade) => {
    if (!contador) return;
    contador.hidden = quantidade === 0;
    const visivel = contador.querySelector('[aria-hidden]');
    if (visivel) visivel.textContent = quantidade;
  };
  const mostrarAviso = (html) => {
    if (!avisoCarrinho) return;
    avisoCarrinho.innerHTML = html;
    avisoCarrinho.hidden = false;
    clearTimeout(tempoAviso);
    tempoAviso = setTimeout(() => { avisoCarrinho.hidden = true; }, 6000);
  };

  /* Formulário de produto: variantes, galeria e adicionar sem recarregar */
  document.querySelectorAll('[data-produto]').forEach((bloco) => {
    const dados = bloco.querySelector('[data-produto-json]');
    if (!dados) return;
    const produto = JSON.parse(dados.textContent);
    const form = bloco.querySelector('[data-produto-form]');
    const campoVariante = form?.querySelector('[data-com-js]');
    // Com JS, o campo escondido manda a variante; o seletor de variante (sem JS) fica desligado.
    if (campoVariante) campoVariante.disabled = false;
    form?.querySelectorAll('[data-sem-js]').forEach((c) => { c.disabled = true; });
    const botao = form?.querySelector('[data-botao-comprar]');
    const preco = bloco.querySelector('[data-produto-preco]');
    const erro = bloco.querySelector('[data-produto-erro]');
    const textos = produto.textos;
    // A barra fixa do celular só existe na página de produto e segue a variante escolhida.
    const barra = bloco.dataset.atualizarUrl === 'sim' ? document.querySelector('[data-barra-compra]') : null;
    const barraBotao = barra?.querySelector('[data-barra-botao]');
    const atualizarBarra = (variante) => {
      if (!barra) return;
      const disponivel = Boolean(variante?.disponivel);
      const rotulo = !variante ? textos.indisponivel : disponivel ? textos.comprar : textos.esgotado;
      barraBotao.disabled = !disponivel;
      barraBotao.textContent = disponivel ? barraBotao.dataset.texto : rotulo;
      barraBotao.setAttribute('aria-label', rotulo);
      if (!variante) return;
      barra.querySelector('[data-barra-preco]').innerHTML = variante.preco_html;
      if (produto.variantes.length > 1) barra.querySelector('[data-barra-nome]').textContent = variante.nome;
      const miniatura = variante.midia_id && bloco.querySelector(`[data-miniatura="${variante.midia_id}"] img`);
      const foto = barra.querySelector('img');
      if (miniatura && foto) { foto.removeAttribute('srcset'); foto.src = miniatura.src; }
    };
    // Tudo abaixo da tela conta como visível: a barra só aparece com o botão acima dela, mesmo num salto de rolagem.
    if (barra && botao && window.IntersectionObserver) {
      new IntersectionObserver(([entrada]) => {
        barra.hidden = entrada.isIntersecting;
      }, { rootMargin: '0px 0px 1000000px 0px' }).observe(botao);
    }

    const escolher = () => {
      const escolhidas = [...form.querySelectorAll('[data-opcao]')].map(
        (grupo) => grupo.querySelector('input:checked')?.value
      );
      const variante = produto.variantes.find((v) => v.opcoes.every((o, i) => o === escolhidas[i]));
      if (!variante) {
        if (botao) { botao.disabled = true; botao.textContent = textos.indisponivel; }
        atualizarBarra(null);
        return;
      }
      campoVariante.value = variante.id;
      if (botao) {
        botao.disabled = !variante.disponivel;
        botao.textContent = variante.disponivel ? textos.comprar : textos.esgotado;
      }
      if (preco) preco.innerHTML = variante.preco_html;
      atualizarBarra(variante);
      if (variante.midia_id) mostrarMidia(variante.midia_id);
      if (bloco.dataset.atualizarUrl === 'sim') {
        const url = new URL(window.location.href);
        url.searchParams.set('variant', variante.id);
        window.history.replaceState({}, '', url);
      }
    };
    form?.querySelectorAll('[data-opcao] input').forEach((r) => r.addEventListener('change', escolher));

    const principal = bloco.querySelector('[data-midia-principal]');
    const mostrarMidia = (id) => {
      if (!principal) return;
      principal.querySelectorAll('[data-midia-id]').forEach((m) => { m.hidden = m.dataset.midiaId !== String(id); });
      bloco.querySelectorAll('[data-miniatura]').forEach((b) => {
        b.setAttribute('aria-current', b.dataset.miniatura === String(id) ? 'true' : 'false');
      });
    };
    bloco.querySelectorAll('[data-miniatura]').forEach((b) => {
      b.addEventListener('click', () => mostrarMidia(b.dataset.miniatura));
    });

    form?.addEventListener('submit', async (e) => {
      if (!window.fetch) return;
      e.preventDefault();
      if (erro) erro.hidden = true;
      botao?.setAttribute('aria-busy', 'true');
      barraBotao?.setAttribute('aria-busy', 'true');
      try {
        const resposta = await fetch(`${window.Shopify?.routes?.root || '/'}cart/add.js`, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new FormData(form),
        });
        const corpo = await resposta.json();
        if (!resposta.ok) throw new Error(corpo.description || corpo.message || textos.erro);
        const carrinho = await (await fetch(`${window.Shopify?.routes?.root || '/'}cart.js`)).json();
        atualizarContador(carrinho.item_count);
        mostrarAviso(`<span>${textos.adicionado}</span><a href="${textos.url_carrinho}">${textos.ver_carrinho}</a>`);
      } catch (falha) {
        if (erro) { erro.textContent = falha.message; erro.hidden = false; if (barra && !barra.hidden) erro.scrollIntoView({ block: 'center' }); }
      } finally {
        botao?.removeAttribute('aria-busy');
        barraBotao?.removeAttribute('aria-busy');
      }
    });
  });

  /* Carrinho: mudar quantidade envia o formulário (sem JS, há o botão "Atualizar") */
  document.querySelectorAll('[data-carrinho-form]').forEach((form) => {
    form.querySelectorAll('.quantidade input').forEach((campo) => {
      campo.addEventListener('change', () => {
        clearTimeout(campo._tempo);
        campo._tempo = setTimeout(() => form.requestSubmit(form.querySelector('[name="update"]')), 450);
      });
    });
  });

  /* Ordenar coleção e busca: muda a página ao escolher */
  document.querySelectorAll('[data-ordenar]').forEach((select) => {
    select.addEventListener('change', () => select.form.requestSubmit());
  });
})();
