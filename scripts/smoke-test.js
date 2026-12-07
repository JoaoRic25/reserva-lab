/**
 * scripts/smoke-test.js
 * Teste de fumaça ponta a ponta: chama a API de verdade (servidor precisa estar
 * rodando) e confere os status e as regras de negócio.
 *
 * Uso:   1) npm run seed      2) npm start      3) em outro terminal: npm run smoke
 * Rode "npm run seed" antes para partir de um banco limpo.
 * Variável opcional: BASE_URL (padrão http://localhost:3000)
 */
const BASE = process.env.BASE_URL || 'http://localhost:3000';
let falhas = 0;

async function req(metodo, caminho, { token, corpo } = {}) {
  const resp = await fetch(`${BASE}/api${caminho}`, {
    method: metodo,
    headers: {
      ...(corpo ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const dados = resp.status === 204 ? null : await resp.json().catch(() => null);
  return { status: resp.status, dados };
}

function conferir(descricao, obtido, esperado) {
  const ok = obtido === esperado;
  if (!ok) falhas += 1;
  console.log(`${ok ? '✓' : '✗'} ${descricao}${ok ? '' : `  (esperado ${esperado}, veio ${obtido})`}`);
}

function dataDaqui(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

(async () => {
  console.log(`Testando ${BASE}\n`);
  const criadas = [];

  // --- autenticação ---
  const admin = (await req('POST', '/auth/login', { corpo: { email: 'admin@lab.com', senha: 'Admin@123' } })).dados;
  const ana = (await req('POST', '/auth/login', { corpo: { email: 'aluno@lab.com', senha: 'Aluno@123' } })).dados;
  const bruno = (await req('POST', '/auth/login', { corpo: { email: 'bruno@lab.com', senha: 'Aluno@123' } })).dados;
  conferir('login do admin devolve token', Boolean(admin && admin.token), true);
  conferir('login com senha errada -> 401', (await req('POST', '/auth/login', { corpo: { email: 'aluno@lab.com', senha: 'errada123' } })).status, 401);
  conferir('login sem corpo válido -> 400', (await req('POST', '/auth/login', { corpo: { email: 'x' } })).status, 400);
  conferir('cadastro com e-mail já existente -> 409', (await req('POST', '/auth/cadastro', { corpo: { nome: 'Ana Repetida', email: 'aluno@lab.com', senha: 'Senha1234' } })).status, 409);
  conferir('cadastro com senha fraca -> 400', (await req('POST', '/auth/cadastro', { corpo: { nome: 'Novo Aluno', email: 'novo@lab.com', senha: '123' } })).status, 400);

  // --- rotas protegidas ---
  conferir('listar salas sem token -> 401', (await req('GET', '/salas')).status, 401);
  conferir('token inválido -> 401', (await req('GET', '/salas', { token: 'abc.def.ghi' })).status, 401);
  const salas = (await req('GET', '/salas', { token: ana.token }));
  conferir('listar salas com token -> 200', salas.status, 200);
  const salaId = salas.dados[0].id;
  conferir('sala inexistente -> 404', (await req('GET', '/salas/99999', { token: ana.token })).status, 404);
  conferir('id inválido na URL -> 400', (await req('GET', '/salas/abc', { token: ana.token })).status, 400);

  // --- papéis ---
  const novaSala = { nome: 'Sala do Teste', tipo: 'sala', capacidade: 10 };
  conferir('aluno criando sala -> 403', (await req('POST', '/salas', { token: ana.token, corpo: novaSala })).status, 403);
  const criadaSala = await req('POST', '/salas', { token: admin.token, corpo: novaSala });
  conferir('admin criando sala -> 201', criadaSala.status, 201);
  conferir('sala com nome repetido -> 409', (await req('POST', '/salas', { token: admin.token, corpo: novaSala })).status, 409);
  conferir('admin excluindo sala sem reservas -> 204', (await req('DELETE', `/salas/${criadaSala.dados.id}`, { token: admin.token })).status, 204);
  conferir('aluno vendo todas as reservas -> 403', (await req('GET', '/reservas', { token: ana.token })).status, 403);
  conferir('aluno vendo o relatório -> 403', (await req('GET', '/reservas/relatorio/por-sala', { token: ana.token })).status, 403);
  conferir('admin vendo o relatório -> 200', (await req('GET', '/reservas/relatorio/por-sala', { token: admin.token })).status, 200);

  // --- regras de negócio das reservas ---
  const dia = dataDaqui(10);
  const base = { salaId, data: dia, finalidade: 'Teste automatizado' };
  const r1 = await req('POST', '/reservas', { token: ana.token, corpo: { ...base, horaInicio: 10 } });
  conferir('R1/criar: primeira reserva -> 201', r1.status, 201);
  if (r1.dados) criadas.push(r1.dados.id);
  conferir('R1: mesma sala e horário (Bruno) -> 409', (await req('POST', '/reservas', { token: bruno.token, corpo: { ...base, horaInicio: 10 } })).status, 409);
  const r2 = await req('POST', '/reservas', { token: ana.token, corpo: { ...base, horaInicio: 11 } });
  conferir('R2: segunda reserva no dia -> 201', r2.status, 201);
  if (r2.dados) criadas.push(r2.dados.id);
  conferir('R2: terceira reserva no mesmo dia -> 409 (limite)', (await req('POST', '/reservas', { token: ana.token, corpo: { ...base, horaInicio: 12 } })).status, 409);
  conferir('R3: data no passado -> 400', (await req('POST', '/reservas', { token: ana.token, corpo: { ...base, data: dataDaqui(-1), horaInicio: 10 } })).status, 400);
  conferir('horário fora da faixa -> 400', (await req('POST', '/reservas', { token: bruno.token, corpo: { ...base, horaInicio: 25 } })).status, 400);
  conferir('sala inexistente na reserva -> 404', (await req('POST', '/reservas', { token: bruno.token, corpo: { ...base, salaId: 99999, horaInicio: 13 } })).status, 404);
  conferir('excluir sala que tem reservas -> 409', (await req('DELETE', `/salas/${salaId}`, { token: admin.token })).status, 409);

  // --- IDOR ---
  if (r1.dados) {
    conferir('IDOR: Bruno lendo reserva da Ana -> 403', (await req('GET', `/reservas/${r1.dados.id}`, { token: bruno.token })).status, 403);
    conferir('IDOR: Bruno cancelando reserva da Ana -> 403', (await req('DELETE', `/reservas/${r1.dados.id}`, { token: bruno.token })).status, 403);
    conferir('dono lendo a própria reserva -> 200', (await req('GET', `/reservas/${r1.dados.id}`, { token: ana.token })).status, 200);
    conferir('admin lendo reserva de qualquer um -> 200', (await req('GET', `/reservas/${r1.dados.id}`, { token: admin.token })).status, 200);
  }
  conferir('reserva inexistente -> 404', (await req('GET', '/reservas/99999', { token: ana.token })).status, 404);
  conferir('minhas reservas -> 200', (await req('GET', '/reservas/minhas', { token: ana.token })).status, 200);
  conferir('disponibilidade mostra horário ocupado',
    (await req('GET', `/salas/${salaId}/disponibilidade?data=${dia}`, { token: ana.token })).dados.horarios.find((h) => h.hora === 10).status, 'ocupado');

  // --- limpeza: cancela o que o teste criou ---
  for (const id of criadas) {
    conferir(`dono cancelando a própria reserva ${id} -> 204`, (await req('DELETE', `/reservas/${id}`, { token: ana.token })).status, 204);
  }

  console.log(falhas === 0 ? '\nTudo certo: todos os testes passaram.' : `\n${falhas} teste(s) falharam.`);
  process.exit(falhas === 0 ? 0 : 1);
})().catch((e) => {
  console.error('Não foi possível rodar o teste. O servidor está rodando? Detalhe:', e.message);
  process.exit(1);
});
