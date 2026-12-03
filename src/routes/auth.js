// routes/auth.js — router "fino": solo conecta rutas con funciones del controlador.
// Aquí también se declara quién puede llamar a cada ruta (middleware de autenticación/rol).
// Montado en app.js como /api/auth.

const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const { login, signup, me } = require('../controllers/authController');

// POST /api/auth/login   body: { email, password }        -> 200 { token, user } | 400 | 401
router.post('/login', login);

// [P2] POST /api/auth/signup  body: { name, email, password } -> 201 { token, user } | 400 | 409
// (sustituye a POST /api/users de la Práctica 1)
router.post('/signup', signup);

// [P2] GET /api/auth/me  (con token)  -> 200 { user } | 401
router.get('/me', requireAuth, me);

module.exports = router;
