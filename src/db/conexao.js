/**
 * db/conexao.js
 * Abre a conexão única com o SQLite e garante que o esquema existe.
 * Camada: dados (infraestrutura). Só a camada de dados importa este arquivo.
 */
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('../config');

fs.mkdirSync(path.dirname(config.dbArquivo), { recursive: true });

const db = new Database(config.dbArquivo);

// ATENÇÃO: no SQLite as chaves estrangeiras vêm DESLIGADAS por padrão.
// Sem esta linha, o banco aceitaria reserva de sala que não existe.
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

module.exports = db;
