/**
 * js/app.js
 * Lógica da interface: login, navegação entre telas e consumo da API.
 *
 * Decisões de segurança e de qualidade deste arquivo:
 *  - Todo dado vindo da API entra na página com textContent (função el),
 *    NUNCA com innerHTML: se um nome de sala tivesse "<script>", ele apareceria
 *    como texto e não seria executado (previne XSS).
 *  - Toda tela que busca dados passa por carregar(), que mostra os 4 estados:
 *    carregando, vazio, erro e sucesso.
 *  - Todo formulário/botão de ação passa por comTrava(), que impede clique
 *    duplo (e, portanto, envio duplicado).
 */
(() => {
  'use strict';

  const $ = (seletor) => document.querySelector(seletor);
  let usuario = null;       // usuário logado (null = ninguém)
  let horaEscolhida = null; // horário clicado na grade da tela "Nova reserva"
  let temporizadorAviso = null;

  // ---------- utilitários de interface ----------

  /**
   * Cria um elemento HTML com texto seguro (textContent).
   * @param {string} tag
   * @param {{texto?: string, classe?: string, aoClicar?: Function, attrs?: object}} [opcoes]
   * @param {Node[]} [filhos]
   * @returns {HTMLElement}
   */
  function el(tag, opcoes = {}, filhos = []) {
    const e = document.createElement(tag);
    if (opcoes.texto !== undefined) e.textContent = opcoes.texto; // nunca innerHTML com dado externo
    if (opcoes.classe) e.className = opcoes.classe;
    if (opcoes.attrs) Object.entries(opcoes.attrs).forEach(([k, v]) => e.setAttribute(k, v));
    if (opcoes.aoClicar) e.addEventListener('click', opcoes.aoClicar);
    filhos.forEach((f) => e.appendChild(f));
    return e;
  }

  /** Mostra uma mensagem rápida no topo da tela. */
  function avisar(mensagem, tipo = 'ok') {
    const caixa = $('#aviso');
    caixa.textContent = mensagem;
    caixa.className = tipo === 'erro' ? 'aviso erro' : 'aviso';
    caixa.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => { caixa.hidden = true; }, 5000);
  }

  /**
   * Busca dados e desenha a tela passando pelos 4 estados.
   * @param {HTMLElement} container onde desenhar
   * @param {() => Promise<any>} buscar função que busca os dados na API
   * @param {(dados:any) => Node} renderizar monta o resultado de sucesso
   * @param {string} msgVazio texto exibido quando não há dados
   */
  async function carregar(container, buscar, renderizar, msgVazio) {
    // Estado 1: carregando
    container.replaceChildren(el('p', { texto: 'Carregando…', classe: 'estado' }));
    try {
      const dados = await buscar();
      const vazio = Array.isArray(dados) ? dados.length === 0 : !dados;
      if (vazio) {
        // Estado 2: vazio
        container.replaceChildren(el('p', { texto: msgVazio, classe: 'estado vazio' }));
        return;
      }
      // Estado 4: sucesso
      container.replaceChildren(renderizar(dados));
    } catch (e) {
      // Estado 3: erro (com opção de tentar de novo)
      container.replaceChildren(
        el('p', { texto: e.message, classe: 'estado erro' }),
        el('button', { texto: 'Tentar novamente', aoClicar: () => carregar(container, buscar, renderizar, msgVazio) })
      );
    }
  }

  /**
   * Proteção contra clique duplo: enquanto a ação roda, ignora novos cliques e
   * desabilita os botões. Funciona para <form> (envio) e para um <button>.
   * @param {HTMLElement} elemento form ou botão
   * @param {() => Promise<void>} acao
   */
  async function comTrava(elemento, acao) {
    if (elemento.dataset.ocupado === '1') return;
    elemento.dataset.ocupado = '1';
    const botoes = elemento.tagName === 'FORM' ? [...elemento.querySelectorAll('button')] : [elemento];
    // Guarda quais já estavam desabilitados (ex.: horários ocupados na grade)
    // para devolvê-los ao estado original, e não reabilitar tudo.
    const estadoOriginal = botoes.map((b) => b.disabled);
    botoes.forEach((b) => { b.disabled = true; });
    try {
      await acao();
    } finally {
      delete elemento.dataset.ocupado;
      botoes.forEach((b, i) => { b.disabled = estadoOriginal[i]; });
    }
  }

  const doisDigitos = (n) => String(n).padStart(2, '0');
  const rotuloHora = (h) => `${doisDigitos(h)}:00 - ${doisDigitos(h + 1)}:00`;
  /** "2026-12-10" -> "10/12/2026" (sem usar Date, para não sofrer com fuso horário) */
  const formatarData = (iso) => iso.split('-').reverse().join('/');
  function hojeLocal() {
    const d = new Date();
    return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
  }

  // ---------- login e cadastro ----------

  function mostrarAba(entrar) {
    $('#form-login').hidden = !entrar;
    $('#form-cadastro').hidden = entrar;
    $('#aba-entrar').classList.toggle('ativa', entrar);
    $('#aba-cadastrar').classList.toggle('ativa', !entrar);
  }

  function mostrarTelaLogin() {
    usuario = null;
    Api.limparToken();
    $('#tela-app').hidden = true;
    $('#tela-login').hidden = false;
    mostrarAba(true);
  }

  function iniciarApp(dadosUsuario) {
    usuario = dadosUsuario;
    $('#tela-login').hidden = true;
    $('#tela-app').hidden = false;
    $('#usuario-info').textContent = `${usuario.nome} (${usuario.papel})`;
    // Esconde as opções de administrador para alunos. É só conforto visual:
    // quem realmente barra o acesso é o servidor (403).
    document.querySelectorAll('.so-admin').forEach((e) => { e.hidden = usuario.papel !== 'admin'; });
    mostrarView('salas');
  }

  $('#aba-entrar').addEventListener('click', () => mostrarAba(true));
  $('#aba-cadastrar').addEventListener('click', () => mostrarAba(false));

  $('#form-login').addEventListener('submit', (ev) => {
    ev.preventDefault();
    comTrava(ev.currentTarget, async () => {
      try {
        const r = await Api.chamar('/auth/login', {
          metodo: 'POST',
          corpo: { email: $('#login-email').value, senha: $('#login-senha').value },
        });
        Api.guardarToken(r.token);
        $('#login-senha').value = '';
        iniciarApp(r.usuario);
      } catch (e) {
        avisar(e.message, 'erro');
      }
    });
  });

  $('#form-cadastro').addEventListener('submit', (ev) => {
    ev.preventDefault();
    comTrava(ev.currentTarget, async () => {
      try {
        const email = $('#cad-email').value;
        await Api.chamar('/auth/cadastro', {
          metodo: 'POST',
          corpo: { nome: $('#cad-nome').value, email, senha: $('#cad-senha').value },
        });
        $('#cad-senha').value = '';
        $('#login-email').value = email;
        mostrarAba(true);
        avisar('Conta criada! Agora é só entrar.');
      } catch (e) {
        avisar(e.message, 'erro');
      }
    });
  });

  $('#btn-sair').addEventListener('click', mostrarTelaLogin);
  // Disparado pelo api.js quando o servidor responde 401 com um token guardado.
  document.addEventListener('sessao-expirada', () => {
    mostrarTelaLogin();
    avisar('Sua sessão expirou. Faça login novamente.', 'erro');
  });

  // ---------- navegação ----------

  const VIEWS = {
    salas: carregarSalas,
    reservar: prepararReserva,
    minhas: carregarMinhas,
    todas: carregarTodas,
    relatorio: carregarRelatorio,
  };

  function mostrarView(nome) {
    Object.keys(VIEWS).forEach((v) => { $(`#view-${v}`).hidden = v !== nome; });
    document.querySelectorAll('.menu button').forEach((b) => {
      b.classList.toggle('ativa', b.dataset.view === nome);
    });
    VIEWS[nome]();
  }
  document.querySelectorAll('.menu button').forEach((b) => {
    b.addEventListener('click', () => mostrarView(b.dataset.view));
  });

  // ---------- Salas ----------

  function cartaoSala(sala) {
    const acoes = el('div', { classe: 'acoes so-admin' });
    if (usuario.papel === 'admin') {
      const btnAtivar = el('button', { texto: sala.ativa ? 'Desativar' : 'Ativar' });
      btnAtivar.addEventListener('click', () => comTrava(btnAtivar, async () => {
        try {
          await Api.chamar(`/salas/${sala.id}`, {
            metodo: 'PUT',
            corpo: { nome: sala.nome, tipo: sala.tipo, capacidade: sala.capacidade, ativa: !sala.ativa },
          });
          carregarSalas();
        } catch (e) { avisar(e.message, 'erro'); }
      }));
      const btnExcluir = el('button', { texto: 'Excluir', classe: 'perigo' });
      btnExcluir.addEventListener('click', () => comTrava(btnExcluir, async () => {
        if (!confirm(`Excluir "${sala.nome}"?`)) return;
        try {
          await Api.chamar(`/salas/${sala.id}`, { metodo: 'DELETE' });
          avisar('Sala excluída.');
          carregarSalas();
        } catch (e) { avisar(e.message, 'erro'); }
      }));
      acoes.append(btnAtivar, btnExcluir);
    }
    return el('div', { classe: 'cartao' }, [
      el('h3', { texto: sala.nome }),
      el('p', { texto: `${sala.tipo === 'laboratorio' ? 'Laboratório' : 'Sala'} · ${sala.capacidade} lugares` }),
      el('span', { texto: sala.ativa ? 'Ativa' : 'Desativada', classe: sala.ativa ? 'selo' : 'selo inativa' }),
      acoes,
    ]);
  }

  function carregarSalas() {
    const tipo = $('#filtro-tipo').value;
    const consulta = tipo ? `?tipo=${encodeURIComponent(tipo)}` : '';
    return carregar(
      $('#lista-salas'),
      () => Api.chamar(`/salas${consulta}`),
      (salas) => el('div', { classe: 'grade-cartoes' }, salas.map(cartaoSala)),
      'Nenhuma sala cadastrada.'
    );
  }
  $('#filtro-tipo').addEventListener('change', carregarSalas);

  $('#form-sala').addEventListener('submit', (ev) => {
    ev.preventDefault();
    comTrava(ev.currentTarget, async () => {
      try {
        await Api.chamar('/salas', {
          metodo: 'POST',
          corpo: {
            nome: $('#sala-nome').value,
            tipo: $('#sala-tipo').value,
            capacidade: Number($('#sala-capacidade').value),
          },
        });
        $('#sala-nome').value = '';
        avisar('Sala cadastrada.');
        carregarSalas();
      } catch (e) { avisar(e.message, 'erro'); }
    });
  });

  // ---------- Nova reserva ----------

  async function prepararReserva() {
    const seletor = $('#res-sala');
    const dataInput = $('#res-data');
    dataInput.min = hojeLocal();
    if (!dataInput.value) dataInput.value = hojeLocal();
    horaEscolhida = null;
    try {
      const salas = await Api.chamar('/salas');
      const ativas = salas.filter((s) => s.ativa); // só salas ativas aceitam reserva
      seletor.replaceChildren(...ativas.map((s) => el('option', { texto: s.nome, attrs: { value: s.id } })));
      if (ativas.length === 0) avisar('Não há salas ativas para reservar.', 'erro');
    } catch (e) {
      avisar(e.message, 'erro');
    }
    carregarGrade();
  }

  function carregarGrade() {
    horaEscolhida = null;
    const salaId = $('#res-sala').value;
    const data = $('#res-data').value;
    const grade = $('#grade-horarios');
    if (!salaId || !data) {
      grade.replaceChildren(el('p', { texto: 'Escolha a sala e a data.', classe: 'estado vazio' }));
      return Promise.resolve();
    }
    return carregar(
      grade,
      async () => (await Api.chamar(`/salas/${salaId}/disponibilidade?data=${encodeURIComponent(data)}`)).horarios,
      (horarios) => el('div', { classe: 'grade-horas' }, horarios.map((h) => {
        const botao = el('button', {
          texto: h.status === 'livre' ? h.rotulo : `${h.rotulo} (${h.status})`,
          attrs: { type: 'button' },
        });
        botao.disabled = h.status !== 'livre';
        botao.addEventListener('click', () => {
          horaEscolhida = h.hora;
          grade.querySelectorAll('button').forEach((b) => b.classList.remove('escolhido'));
          botao.classList.add('escolhido');
        });
        return botao;
      })),
      'Sem horários para exibir.'
    );
  }
  $('#res-sala').addEventListener('change', carregarGrade);
  $('#res-data').addEventListener('change', carregarGrade);

  $('#form-reserva').addEventListener('submit', (ev) => {
    ev.preventDefault();
    comTrava(ev.currentTarget, async () => {
      if (horaEscolhida === null) { avisar('Escolha um horário livre na grade.', 'erro'); return; }
      try {
        await Api.chamar('/reservas', {
          metodo: 'POST',
          corpo: {
            salaId: Number($('#res-sala').value),
            data: $('#res-data').value,
            horaInicio: horaEscolhida,
            finalidade: $('#res-finalidade').value,
          },
        });
        avisar('Reserva criada com sucesso!');
        $('#res-finalidade').value = '';
      } catch (e) {
        // Aqui aparecem as mensagens das regras do servidor (ex.: 409 horário ocupado).
        avisar(e.message, 'erro');
      }
      await carregarGrade(); // atualiza a grade com o que está de fato no servidor
    });
  });

  // ---------- Listas de reservas ----------

  function cartaoReserva(reserva, mostrarUsuario, aoCancelar) {
    const btn = el('button', { texto: 'Cancelar reserva', classe: 'perigo' });
    btn.addEventListener('click', () => comTrava(btn, async () => {
      if (!confirm('Cancelar esta reserva?')) return;
      try {
        await Api.chamar(`/reservas/${reserva.id}`, { metodo: 'DELETE' });
        avisar('Reserva cancelada.');
        aoCancelar();
      } catch (e) { avisar(e.message, 'erro'); }
    }));
    const linhas = [
      el('h3', { texto: reserva.salaNome }),
      el('p', { texto: `${formatarData(reserva.data)} · ${rotuloHora(reserva.horaInicio)}` }),
      el('p', { texto: reserva.finalidade }),
    ];
    if (mostrarUsuario) linhas.push(el('p', { texto: `Reservado por: ${reserva.usuarioNome}` }));
    linhas.push(el('div', { classe: 'acoes' }, [btn]));
    return el('div', { classe: 'cartao' }, linhas);
  }

  function carregarMinhas() {
    return carregar(
      $('#lista-minhas'),
      () => Api.chamar('/reservas/minhas'),
      (reservas) => el('div', { classe: 'grade-cartoes' }, reservas.map((r) => cartaoReserva(r, false, carregarMinhas))),
      'Você ainda não tem reservas.'
    );
  }

  function carregarTodas() {
    const data = $('#filtro-data').value;
    const consulta = data ? `?data=${encodeURIComponent(data)}` : '';
    return carregar(
      $('#lista-todas'),
      () => Api.chamar(`/reservas${consulta}`),
      (reservas) => el('div', { classe: 'grade-cartoes' }, reservas.map((r) => cartaoReserva(r, true, carregarTodas))),
      'Nenhuma reserva encontrada.'
    );
  }
  $('#filtro-data').addEventListener('change', carregarTodas);
  $('#btn-limpar-data').addEventListener('click', () => { $('#filtro-data').value = ''; carregarTodas(); });

  // ---------- Relatório ----------

  function carregarRelatorio() {
    return carregar(
      $('#tabela-relatorio'),
      async () => (await Api.chamar('/reservas/relatorio/por-sala')),
      (rel) => {
        const cabecalho = el('tr', {}, ['Sala', 'Reservas', 'Usuários distintos'].map((t) => el('th', { texto: t })));
        const linhas = rel.porSala.map((l) => el('tr', {}, [
          el('td', { texto: l.salaNome }),
          el('td', { texto: String(l.totalReservas) }),
          el('td', { texto: String(l.usuariosDistintos) }),
        ]));
        return el('div', {}, [
          el('table', {}, [el('thead', {}, [cabecalho]), el('tbody', {}, linhas)]),
          el('p', { texto: `Total geral de reservas: ${rel.totalGeral}`, classe: 'rotulo' }),
        ]);
      },
      'Sem dados para o relatório.'
    );
  }

  // ---------- inicialização ----------

  async function iniciar() {
    if (!Api.obterToken()) { mostrarTelaLogin(); return; }
    try {
      iniciarApp(await Api.chamar('/auth/eu')); // confirma que o token guardado ainda vale
    } catch (e) {
      mostrarTelaLogin();
    }
  }
  iniciar();
})();
