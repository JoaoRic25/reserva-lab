/**
 * routes/salasRoutes.js
 * Rotas HTTP de salas e laboratórios (/api/salas). Rotas finas: chamam o serviço.
 * Camada: rotas (HTTP).
 *
 * Leitura: qualquer usuário logado. Criar, editar e excluir: somente admin.
 */
const express = require('express');
const salasService = require('../services/salasService');
const autenticar = require('../middleware/autenticar');
const exigirPapel = require('../middleware/exigirPapel');
const envolver = require('../middleware/envolver');

const router = express.Router();

// Tudo daqui para baixo exige login (401 se não houver token válido).
router.use(autenticar);

// GET /api/salas?tipo=laboratorio -> 200 | 400 | 401
router.get('/', envolver(async (req, res) => {
  res.status(200).json(salasService.listar(req.query.tipo));
}));

// GET /api/salas/:id/disponibilidade?data=AAAA-MM-DD -> 200 | 400 | 401 | 404
router.get('/:id/disponibilidade', envolver(async (req, res) => {
  res.status(200).json(salasService.disponibilidade(req.params.id, req.query.data));
}));

// GET /api/salas/:id -> 200 | 400 | 401 | 404
router.get('/:id', envolver(async (req, res) => {
  res.status(200).json(salasService.obter(req.params.id));
}));

// POST /api/salas (admin) -> 201 | 400 | 401 | 403 | 409
router.post('/', exigirPapel('admin'), envolver(async (req, res) => {
  res.status(201).json(salasService.criar(req.body));
}));

// PUT /api/salas/:id (admin) -> 200 | 400 | 401 | 403 | 404 | 409
router.put('/:id', exigirPapel('admin'), envolver(async (req, res) => {
  res.status(200).json(salasService.atualizar(req.params.id, req.body));
}));

// DELETE /api/salas/:id (admin) -> 204 | 400 | 401 | 403 | 404 | 409
router.delete('/:id', exigirPapel('admin'), envolver(async (req, res) => {
  salasService.remover(req.params.id);
  res.status(204).end();
}));

module.exports = router;
