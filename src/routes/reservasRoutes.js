/**
 * routes/reservasRoutes.js
 * Rotas HTTP de reservas (/api/reservas). Rotas finas: chamam o serviço.
 * Camada: rotas (HTTP).
 *
 * ATENÇÃO à ordem: rotas com caminho fixo ("/minhas", "/relatorio/por-sala")
 * vêm ANTES de "/:id". Se "/:id" viesse primeiro, o Express trataria a palavra
 * "minhas" como se fosse um id.
 */
const express = require('express');
const reservasService = require('../services/reservasService');
const autenticar = require('../middleware/autenticar');
const exigirPapel = require('../middleware/exigirPapel');
const envolver = require('../middleware/envolver');

const router = express.Router();

router.use(autenticar);

// POST /api/reservas -> 201 | 400 | 401 | 404 | 409
// O usuário da reserva é SEMPRE o do token (req.usuario.id), nunca o do corpo.
router.post('/', envolver(async (req, res) => {
  res.status(201).json(reservasService.criar(req.usuario.id, req.body));
}));

// GET /api/reservas/minhas -> 200 | 401
router.get('/minhas', envolver(async (req, res) => {
  res.status(200).json(reservasService.listarMinhas(req.usuario.id));
}));

// GET /api/reservas/relatorio/por-sala (admin) -> 200 | 401 | 403
router.get('/relatorio/por-sala', exigirPapel('admin'), envolver(async (req, res) => {
  res.status(200).json(reservasService.relatorioPorSala());
}));

// GET /api/reservas?data=AAAA-MM-DD (admin) -> 200 | 400 | 401 | 403
router.get('/', exigirPapel('admin'), envolver(async (req, res) => {
  res.status(200).json(reservasService.listarTodas(req.query.data));
}));

// GET /api/reservas/:id (dono ou admin) -> 200 | 400 | 401 | 403 | 404
router.get('/:id', envolver(async (req, res) => {
  res.status(200).json(reservasService.obter(req.usuario, req.params.id));
}));

// DELETE /api/reservas/:id (dono ou admin) -> 204 | 400 | 401 | 403 | 404
router.delete('/:id', envolver(async (req, res) => {
  reservasService.cancelar(req.usuario, req.params.id);
  res.status(204).end();
}));

module.exports = router;
