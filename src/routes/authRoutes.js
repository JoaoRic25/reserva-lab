/**
 * routes/authRoutes.js
 * Rotas HTTP de autenticação (/api/auth). Rotas "finas": só leem a requisição,
 * chamam o serviço e devolvem a resposta. Nenhuma regra e nenhum SQL aqui.
 * Camada: rotas (HTTP).
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const authService = require('../services/authService');
const autenticar = require('../middleware/autenticar');
const envolver = require('../middleware/envolver');

const router = express.Router();

// Defesa contra força bruta (adivinhar senhas): no máximo 10 tentativas FALHAS
// por IP a cada 15 minutos. Logins corretos não contam (skipSuccessfulRequests).
const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { erro: 'Muitas tentativas de login. Tente novamente em 15 minutos' },
});

// POST /api/auth/cadastro -> 201 | 400 | 409
router.post('/cadastro', envolver(async (req, res) => {
  const usuario = await authService.cadastrar(req.body);
  res.status(201).json(usuario);
}));

// POST /api/auth/login -> 200 | 400 | 401 | 429
router.post('/login', limiteLogin, envolver(async (req, res) => {
  const resultado = await authService.login(req.body);
  res.status(200).json(resultado);
}));

// GET /api/auth/eu -> 200 | 401   (devolve o usuário do token)
router.get('/eu', autenticar, (req, res) => {
  res.status(200).json(req.usuario);
});

module.exports = router;
