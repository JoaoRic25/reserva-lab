/**
 * db/seed.js
 * Script de seed: apaga os dados e recria dados de demonstração.
 * Uso: npm run seed   (pode ser repetido quantas vezes quiser)
 * Camada: dados (script utilitário, fora do fluxo da API).
 *
 * Contas criadas (senhas só existem aqui e no README; no banco fica o hash):
 *   admin@lab.com  / Admin@123  (papel admin)
 *   aluno@lab.com  / Aluno@123  (papel aluno)
 *   bruno@lab.com  / Aluno@123  (papel aluno)
 */
const bcrypt = require('bcryptjs');
const db = require('./conexao');
const { hojeISO, adicionarDias } = require('../utils/datas');

const hoje = hojeISO();

// Tudo dentro de UMA transação: ou o seed inteiro funciona, ou nada muda.
const popular = db.transaction(() => {
  db.exec('DELETE FROM reservas; DELETE FROM salas; DELETE FROM usuarios;');
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('reservas', 'salas', 'usuarios');");

  const inserirUsuario = db.prepare(
    'INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES (?, ?, ?, ?)'
  );
  const inserirSala = db.prepare(
    'INSERT INTO salas (nome, tipo, capacidade) VALUES (?, ?, ?)'
  );
  const inserirReserva = db.prepare(
    'INSERT INTO reservas (sala_id, usuario_id, data, hora_inicio, finalidade) VALUES (?, ?, ?, ?, ?)'
  );

  const admin = inserirUsuario.run('Administrador', 'admin@lab.com', bcrypt.hashSync('Admin@123', 10), 'admin').lastInsertRowid;
  const ana = inserirUsuario.run('Ana Aluna', 'aluno@lab.com', bcrypt.hashSync('Aluno@123', 10), 'aluno').lastInsertRowid;
  const bruno = inserirUsuario.run('Bruno Aluno', 'bruno@lab.com', bcrypt.hashSync('Aluno@123', 10), 'aluno').lastInsertRowid;

  const lab1 = inserirSala.run('Laboratório de Informática 1', 'laboratorio', 30).lastInsertRowid;
  inserirSala.run('Laboratório de Informática 2', 'laboratorio', 25);
  const redes = inserirSala.run('Laboratório de Redes', 'laboratorio', 20).lastInsertRowid;
  const sala101 = inserirSala.run('Sala 101', 'sala', 40).lastInsertRowid;
  inserirSala.run('Sala 102', 'sala', 35);
  inserirSala.run('Sala de Reuniões', 'sala', 12);

  // Datas sempre no futuro, para o seed funcionar em qualquer dia.
  const amanha = adicionarDias(hoje, 1);
  // Ana já tem 2 reservas amanhã: tentar uma terceira exibe a regra do limite diário.
  inserirReserva.run(lab1, ana, amanha, 8, 'Aula de Programação Web');
  inserirReserva.run(lab1, ana, amanha, 9, 'Aula de Programação Web (parte 2)');
  inserirReserva.run(sala101, bruno, amanha, 10, 'Reunião do grupo de estudos');
  inserirReserva.run(lab1, bruno, adicionarDias(hoje, 2), 14, 'Monitoria de Banco de Dados');
  inserirReserva.run(redes, admin, adicionarDias(hoje, 3), 15, 'Manutenção dos equipamentos');
});

popular();
console.log('Seed concluído: 3 usuários, 6 salas e 5 reservas.');
console.log('Contas: admin@lab.com / Admin@123  |  aluno@lab.com / Aluno@123  |  bruno@lab.com / Aluno@123');
