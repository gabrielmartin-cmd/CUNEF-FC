// authController.js — autenticación: login, registro y "¿quién soy?".
//   POST /api/auth/login   -> 200 { token, user }
//   POST /api/auth/signup  -> 201 { token, user }   [P2] antes era POST /api/users (usersController.js, ya borrado)
//   GET  /api/auth/me      -> 200 { user }          [P2] nuevo: lo usa React para recuperar la sesión al recargar
const bcrypt = require('bcryptjs');
const models = require('../models');   // [P2] antes: require('../data/store') (arrays en memoria)
const { signToken } = require('../middleware/auth');
const { validateLogin, validateSignup } = require('../validators/userValidator');
const { HttpError, conflict, validationError } = require('../utils');

// Coste de bcrypt: 10 "rondas" = 2^10 vueltas del algoritmo. Hace que comprobar UNA contraseña tarde
// ~100 ms (nada para un usuario) pero que probar millones de contraseñas robadas sea lentísimo.
const BCRYPT_ROUNDS = 10;

// Si el email no existe comparamos igualmente contra un hash falso: así la respuesta tarda lo mismo
// y nadie puede averiguar qué emails están registrados midiendo el tiempo.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

// [P2] La forma PÚBLICA de un usuario: lo que puede ver el navegador. Nunca incluye password_hash.
const toPublicUser = (u) => ({ id: u.user_id, name: u.name, email: u.email, role: u.role, playerId: u.player_id });

// POST /api/auth/login   body: { email, password }
function login(req, res) {
    const { valid, errors, data } = validateLogin(req.body);
    if (!valid) throw validationError(errors);

    const user = models.users.findByEmail(data.email);
    const ok = bcrypt.compareSync(data.password, user ? user.password_hash : DUMMY_HASH);
    // Mismo mensaje para "no existe" y "contraseña mal": no damos pistas de qué emails hay.
    if (!user || !ok) throw new HttpError(401, 'Incorrect email or password');

    res.json({ token: signToken(user), user: toPublicUser(user) });
}

// POST /api/auth/signup   body: { name, email, password }
// [P2] Movido desde usersController.js (POST /api/users): el enunciado pide el registro en routes/auth.js.
// Siempre crea un "fan": el rol lo escribe el modelo, nunca lo elige el cliente (si manda "role": "admin",
// el validador lo descarta porque no es un campo conocido).
function signup(req, res) {
    const { valid, errors, data } = validateSignup(req.body);
    if (!valid) throw validationError(errors);
    if (models.users.findByEmail(data.email)) throw conflict('That email is already registered');

    // Nunca se guarda la contraseña en claro: solo su hash. hashSync añade una "sal" aleatoria, por eso
    // dos usuarios con la misma contraseña tienen hashes distintos.
    const passwordHash = bcrypt.hashSync(data.password, BCRYPT_ROUNDS);
    const id = models.users.createFan({ name: data.name, email: data.email, passwordHash });
    const user = models.users.findById(id);

    // [P2] Devolvemos ya el token: tras registrarse, el usuario queda dentro sin tener que hacer login
    // (antes la web tenía que llamar a /api/users y luego a /api/auth/login).
    res.status(201).json({ token: signToken(user), user: toPublicUser(user) });
}

// GET /api/auth/me   (requireAuth en la ruta: sin token válido -> 401)
// [P2] React guarda el token en localStorage. Al recargar la página pregunta "¿de quién es este token?"
// para pintar el nombre en la cabecera. Leemos el usuario de la BD (no solo del token) para que, si la
// cuenta se borró, la sesión deje de valer.
function me(req, res) {
    const user = models.users.findById(req.user.userId);
    if (!user) throw new HttpError(401, 'This account no longer exists');
    res.json({ user: toPublicUser(user) });
}

module.exports = { login, signup, me };
