// app.js — construye la aplicación Express. NO arranca el servidor (eso lo hace server.js),
// así los tests pueden importar la app sin abrir un puerto.
//
// Orden (importa, Express los recorre de arriba abajo):
//   1. middleware (JSON, logger, cabeceras)
//   2. routers de la API bajo /api/<recurso>    ([P2] ya no se sirve public/: ver más abajo)
//   3. 404 en JSON para cualquier ruta que nadie haya atendido
//   4. gestor de errores, el ÚLTIMO

const express = require('express');
const logger = require('./middleware/logger');

const app = express();

// ---------- 1. Middleware ----------
// Parsea los cuerpos JSON y los deja en req.body. El límite evita bodies gigantes.
app.use(express.json({ limit: '50kb' }));
// Una línea por petición: "GET /api/players 200 3ms"
app.use(logger);
// Cabeceras de seguridad básicas en todas las respuestas.
app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
    next();
});

// [P2 · Parte C] Ya NO hay CORS ni express.static. En la Práctica 1 este servidor también enviaba la web
// de public/ (express.static) y tenía un CORS para abrir los .html con doble clic o con Live Server.
// Ahora la web es la app React de client/: en desarrollo la sirve Vite (http://localhost:5173) y su
// proxy reenvía /api/... a este servidor, así que el navegador ve UN solo origen y no necesita CORS.
// Este servidor queda como lo que es: solo una API JSON.

// ---------- 2. API: un router por recurso ----------
app.use('/api/players', require('./routes/players'));            // recurso PRINCIPAL
app.use('/api/teams', require('./routes/teams'));
app.use('/api/matches', require('./routes/matches'));
app.use('/api/news', require('./routes/news'));
app.use('/api/training-sessions', require('./routes/trainingSessions'));
app.use('/api/attendances', require('./routes/attendances'));
// Extra (no son recursos con CRUD): clasificación calculada, login y registro.
app.use('/api/standings', require('./routes/standings'));
app.use('/api/auth', require('./routes/auth'));      // [P2] login, signup y me (antes el registro era /api/users)
app.use('/api/options', require('./routes/options'));  // [P2 · Parte C] listas cerradas para los <select> de React

// ---------- 3. 404 en JSON ----------
// Si ninguna ruta ha respondido, la ruta no existe (también "/" o "/squad": la web ya no está aquí).
app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ---------- 4. Gestor de errores (4 parámetros = Express sabe que es de errores) ----------
// Todos los throw de los controladores acaban aquí. Siempre responde JSON y NUNCA envía la traza.
app.use((err, req, res, next) => {
    // JSON mal escrito en el body (lo detecta express.json)
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ errors: [{ field: 'body', message: 'The body is not valid JSON' }] });
    }
    // [P2] Errores de restricciones de SQLite (better-sqlite3 los lanza con err.code = 'SQLITE_CONSTRAINT_...').
    // Los controladores ya comprueban casi todo antes (409 con mensaje claro), pero la BD es la última
    // barrera: si algo se escapa, respondemos 409 y no un 500 que parezca un fallo del servidor.
    //   UNIQUE           -> un valor repetido (dorsal, email, asistencia duplicada...)
    //   FOREIGNKEY       -> se apunta a algo que no existe
    //   TRIGGER          -> un ON DELETE RESTRICT ha bloqueado un borrado (SQLite lo informa así, lo vimos en el Paso A1)
    // (CHECK y NOTNULL no se traducen: si saltan es que a un validador le falta una regla, y eso es un bug -> 500.)
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return res.status(409).json({ error: 'A record with the same unique value already exists' });
    }
    if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || err.code === 'SQLITE_CONSTRAINT_TRIGGER') {
        return res.status(409).json({ error: 'This item is linked to other data (for example, a user account) and cannot be changed or deleted' });
    }

    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err.stack);          // la traza solo en el terminal del servidor
    if (status === 400 && Array.isArray(err.errors)) return res.status(400).json({ errors: err.errors });
    // En un 500 no se enseña el mensaje interno al cliente.
    res.status(status).json({ error: status >= 500 ? 'Internal Server Error' : err.message });
});

module.exports = app;
