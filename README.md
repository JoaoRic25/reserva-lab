# ReservaLab

Sistema web de **reserva de laboratórios e salas**: alunos escolhem uma sala, uma data e um horário livre e reservam; o administrador cadastra as salas e acompanha o uso. Projeto da AP2 de Desenvolvimento Web (front end + API em Node.js/Express + banco SQLite + segurança).

**Regra principal (garantida pelo servidor e pelo banco):** sala com reserva no horário recusa a segunda.

## Atores e casos de uso

| Papel | Pode |
|---|---|
| **aluno** | criar conta e entrar; ver salas e a grade de horários; reservar; ver e cancelar **as próprias** reservas |
| **admin** | tudo que o aluno faz, mais: cadastrar, editar, ativar/desativar e excluir salas; ver e cancelar **todas** as reservas; ver o relatório de uso por sala |

Quem se cadastra pela tela sempre vira `aluno`. Administradores são criados apenas pelo seed.

## Como instalar e rodar

Pré-requisito: **Node.js 20 ou superior** (`node -v`).

```bash
git clone <URL-DO-SEU-REPOSITORIO>
cd reserva-lab
npm install
cp .env.example .env        # no Windows (cmd): copy .env.example .env
# edite o .env e preencha JWT_SECRET (veja a próxima seção)
npm run seed                # cria o banco e os dados de demonstração
npm start                   # sobe em http://localhost:3000
```

Para desenvolver com reinício automático: `npm run dev`.
Para testar a API de ponta a ponta (com o servidor rodando em outro terminal): `npm run smoke`.

## Variáveis de ambiente (`.env.example`)

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `JWT_SECRET` | **sim** (mínimo 32 caracteres) | segredo que assina os tokens JWT |
| `PORT` | não (padrão 3000) | porta do servidor |
| `JWT_EXPIRA_EM` | não (padrão 2h) | validade do token |
| `DB_ARQUIVO` | não (padrão `data/reservas.db`) | arquivo do banco SQLite |

Para gerar um `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

O `.env` **não é versionado** (está no `.gitignore`). Sem `JWT_SECRET` válido o servidor se recusa a iniciar.

## Usuários de teste (criados por `npm run seed`)

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@lab.com` | `Admin@123` |
| aluno | `aluno@lab.com` | `Aluno@123` |
| aluno | `bruno@lab.com` | `Aluno@123` |

**Roteiro rápido para ver as regras funcionando** (o seed já deixa os dados prontos):

1. Entre como `bruno@lab.com`, vá em *Nova reserva*, escolha *Laboratório de Informática 1*, a data de **amanhã**: os horários 08:00 e 09:00 aparecem como ocupados (regra principal; pela API a tentativa devolve 409).
2. Entre como `aluno@lab.com`: ela já tem 2 reservas amanhã. Tentar uma terceira no mesmo dia devolve 409 (limite diário).
3. Como `aluno@lab.com`, tente abrir `/api/reservas/<id de uma reserva do Bruno>` pela API: devolve 403 (proteção contra IDOR).
4. Entre como `admin@lab.com`: aparecem *Todas as reservas* e *Relatório*, e as opções de gerenciar salas.

## Contrato da API

Todas as respostas são JSON; erros têm o formato `{ "erro": "mensagem" }`. Rotas protegidas exigem o cabeçalho `Authorization: Bearer <token>`.

| Método | Rota | Papel exigido | Status possíveis |
|---|---|---|---|
| POST | `/api/auth/cadastro` | público | 201, 400, 409 |
| POST | `/api/auth/login` | público | 200, 400, 401, 429 |
| GET | `/api/auth/eu` | logado | 200, 401 |
| GET | `/api/salas?tipo=` | logado | 200, 400, 401 |
| GET | `/api/salas/:id` | logado | 200, 400, 401, 404 |
| GET | `/api/salas/:id/disponibilidade?data=AAAA-MM-DD` | logado | 200, 400, 401, 404 |
| POST | `/api/salas` | admin | 201, 400, 401, 403, 409 |
| PUT | `/api/salas/:id` | admin | 200, 400, 401, 403, 404, 409 |
| DELETE | `/api/salas/:id` | admin | 204, 400, 401, 403, 404, 409 |
| POST | `/api/reservas` | logado | 201, 400, 401, 404, 409 |
| GET | `/api/reservas/minhas` | logado | 200, 401 |
| GET | `/api/reservas?data=AAAA-MM-DD` | admin | 200, 400, 401, 403 |
| GET | `/api/reservas/relatorio/por-sala` | admin | 200, 401, 403 |
| GET | `/api/reservas/:id` | dono da reserva ou admin | 200, 400, 401, 403, 404 |
| DELETE | `/api/reservas/:id` | dono da reserva ou admin | 204, 400, 401, 403, 404 |

Qualquer rota pode ainda devolver 413 (corpo grande demais) ou 500 (erro interno, sem detalhes técnicos).

Exemplo de criação de reserva:

```http
POST /api/reservas
Authorization: Bearer <token>
Content-Type: application/json

{ "salaId": 1, "data": "2026-12-15", "horaInicio": 14, "finalidade": "Aula de Banco de Dados" }
```

`horaInicio` é a hora cheia de início (7 a 21); cada reserva dura 1 hora.

## Modelo de dados

```
usuarios (1) ───< reservas >─── (1) salas
```

| Tabela | Colunas principais |
|---|---|
| `usuarios` | `id` (PK), `nome`, `email` (UNIQUE), `senha_hash`, `papel` (CHECK aluno/admin) |
| `salas` | `id` (PK), `nome` (UNIQUE), `tipo` (CHECK laboratorio/sala), `capacidade` (CHECK > 0), `ativa` |
| `reservas` | `id` (PK), `sala_id` (FK), `usuario_id` (FK), `data`, `hora_inicio` (CHECK 7 a 21), `finalidade` |

| Restrição | Regra que protege |
|---|---|
| `UNIQUE (sala_id, data, hora_inicio)` em `reservas` | duas reservas não ocupam a mesma sala no mesmo horário, mesmo com requisições simultâneas |
| `FOREIGN KEY` de `reservas` para `salas` e `usuarios` | não existe reserva de sala/usuário inexistente; sala com reservas não pode ser excluída |
| `UNIQUE (email)` em `usuarios` | um e-mail não cria duas contas |
| `CHECK (papel IN ...)` | só existem os papéis aluno e admin |
| `CHECK (hora_inicio BETWEEN 7 AND 21)` | só há reservas entre 07:00 e 22:00 |

Esquema completo: `src/db/schema.sql`. Consultas com **JOIN**: `buscarDetalhePorId`, `listarDoUsuario` e `listarTodas` em `src/data/reservasData.js`. Consultas com **agregação**: `contarDoUsuarioNoDia` (COUNT) e `resumoPorSala` (COUNT + GROUP BY) no mesmo arquivo. Todas as consultas são parametrizadas.

## Arquitetura

```
public/ (HTML, CSS, JS)  ->  routes (HTTP)  ->  services (regras)  ->  data (SQL)  ->  SQLite
                              middleware: autenticar, exigirPapel, envolver, erros
```

```
src/
  server.js, app.js, config.js
  routes/       authRoutes, salasRoutes, reservasRoutes      (um arquivo por recurso, rotas finas)
  services/     authService, salasService, reservasService   (regras de negócio)
  data/         usuariosData, salasData, reservasData, ...   (todo o SQL)
  middleware/   autenticar, exigirPapel, envolver, erros
  db/           schema.sql, conexao.js, seed.js
  utils/        validar, erros, datas, horarios
public/         index.html, css/estilo.css, js/api.js, js/app.js
scripts/        smoke-test.js
```

Nenhum SQL fica nas rotas ou nos serviços.

## Regras de negócio implementadas

| Regra | Onde está | Resposta |
|---|---|---|
| R1. Uma sala não tem duas reservas no mesmo dia e horário | `src/services/reservasService.js` (`criar`) e `UNIQUE` em `src/db/schema.sql` | 409 |
| R2. Cada usuário tem no máximo 2 reservas por dia (contagem e gravação na mesma transação) | `src/services/reservasService.js` (`criar`, constante `LIMITE_RESERVAS_POR_DIA`) | 409 |
| R3. Não se reserva horário que já passou | `src/services/reservasService.js` (`criar`) | 400 |
| R4. Sala desativada não aceita reservas | `src/services/reservasService.js` (`criar`) | 409 |
| R5. Só o dono (ou admin) vê ou cancela uma reserva | `src/services/reservasService.js` (`obter`, `cancelar`) | 403 |
| R6. Sala com reservas não pode ser excluída | `FOREIGN KEY` + `src/services/salasService.js` (`remover`) | 409 |

## Medidas de segurança

| Medida | Arquivo |
|---|---|
| Senhas guardadas com hash bcrypt (biblioteca `bcryptjs`, mesmo algoritmo), nunca em texto puro | `src/services/authService.js` |
| Autenticação com JWT (HS256, expiração, algoritmo fixado na verificação); usuário relido do banco a cada requisição | `src/services/authService.js`, `src/middleware/autenticar.js` |
| Dois papéis (`aluno` e `admin`) e rotas protegidas por papel | `src/middleware/exigirPapel.js`, `src/routes/*.js` |
| Cadastro público cria sempre `aluno` (o papel enviado no corpo é ignorado) | `src/services/authService.js` |
| Proteção contra IDOR: o dono do recurso é conferido; o id do usuário vem do token, nunca do corpo ou da URL | `src/services/reservasService.js`, `src/routes/reservasRoutes.js` |
| Validação de toda entrada no servidor (tipo, formato e faixa) | `src/utils/validar.js`, `src/services/*.js` |
| Consultas SQL parametrizadas (sem concatenação) | `src/data/*.js` |
| `helmet`: cabeçalhos de segurança e Content-Security-Policy | `src/app.js` |
| Limite de tentativas de login (10 falhas por IP a cada 15 minutos) | `src/routes/authRoutes.js` |
| Limite de tamanho do corpo JSON (10 kb) | `src/app.js` |
| Mesma origem para front e API (sem CORS aberto) | `src/app.js` |
| Mensagem de login igual para e-mail inexistente e senha errada; tempo de resposta igualado | `src/services/authService.js` |
| Erros internos não vazam detalhes ao cliente | `src/middleware/erros.js` |
| Dados da API exibidos com `textContent` (nunca `innerHTML`) | `public/js/app.js` |
| Proteção contra clique duplo em formulários e botões de ação | `public/js/app.js` (`comTrava`) |
| Segredos fora do código (`.env` não versionado, `.env.example` versionado) | `src/config.js`, `.gitignore` |

## Limitações conhecidas e o que ficou de fora

- O token JWT fica no `sessionStorage`. É simples, mas um XSS poderia lê-lo; mitigado por `textContent` e pela CSP do `helmet`. Uma alternativa mais robusta seria um cookie `HttpOnly` com proteção contra CSRF.
- O limite de tentativas de login fica na memória do processo: reiniciar o servidor zera a contagem, e não serve para vários servidores ao mesmo tempo.
- Não há recuperação de senha, confirmação de e-mail nem edição de reservas (só cancelar e criar outra).
- Horários são blocos fixos de 1 hora, das 07:00 às 22:00; o dia é calculado no fuso do servidor.
- Não há testes unitários; a verificação é feita pelo teste de fumaça `npm run smoke` e manualmente pela interface.
- Não há paginação nas listas.
