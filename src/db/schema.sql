-- db/schema.sql
-- Esquema do banco (SQLite). Camada: dados.
-- É executado a cada início do servidor; "IF NOT EXISTS" torna isso seguro.
--
-- Mapa "restrição -> regra de negócio que ela protege":
--   UNIQUE (sala_id, data, hora_inicio) -> uma sala NÃO tem duas reservas no mesmo horário
--   CHECK  (hora_inicio BETWEEN 7 AND 21) -> só existem horários entre 07:00 e 22:00
--   CHECK  (papel IN (...))               -> só existem os papéis 'aluno' e 'admin'
--   UNIQUE (usuarios.email)               -> um e-mail não cria duas contas
--   REFERENCES (chaves estrangeiras)      -> não existe reserva de sala/usuário inexistente
--                                            e não se apaga sala que tem reservas

CREATE TABLE IF NOT EXISTS usuarios (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nome        TEXT    NOT NULL,
  email       TEXT    NOT NULL UNIQUE,
  senha_hash  TEXT    NOT NULL,                       -- hash bcrypt, nunca a senha
  papel       TEXT    NOT NULL CHECK (papel IN ('aluno', 'admin')),
  criado_em   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS salas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nome        TEXT    NOT NULL UNIQUE,
  tipo        TEXT    NOT NULL CHECK (tipo IN ('laboratorio', 'sala')),
  capacidade  INTEGER NOT NULL CHECK (capacidade > 0),
  ativa       INTEGER NOT NULL DEFAULT 1 CHECK (ativa IN (0, 1))
);

CREATE TABLE IF NOT EXISTS reservas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  sala_id     INTEGER NOT NULL REFERENCES salas(id),
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id),
  data        TEXT    NOT NULL,                       -- AAAA-MM-DD
  hora_inicio INTEGER NOT NULL CHECK (hora_inicio BETWEEN 7 AND 21),
  finalidade  TEXT    NOT NULL,
  criada_em   TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (sala_id, data, hora_inicio)
);

CREATE INDEX IF NOT EXISTS idx_reservas_usuario_data ON reservas (usuario_id, data);
