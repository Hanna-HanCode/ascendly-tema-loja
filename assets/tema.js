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

    const escolher = () => {
      const escolhidas = [...form.querySelectorAll('[data-opcao]')].map(
        (grupo) => grupo.querySelector('input:checked')?.value
      );
      const variante = produto.variantes.find((v) => v.opcoes.every((o, i) => o === escolhidas[i]));
      if (!variante) {
        if (botao) { botao.disabled = true; botao.textContent = textos.indisponivel; }
        return;
      }
      campoVariante.value = variante.id;
      if (botao) {
        botao.disabled = !variante.disponivel;
        botao.textContent = variante.disponivel ? textos.comprar : textos.esgotado;
      }
      if (preco) preco.innerHTML = variante.preco_html;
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
        if (erro) { erro.textContent = falha.message; erro.hidden = false; }
      } finally {
        botao?.removeAttribute('aria-busy');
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
