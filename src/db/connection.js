// =====================================================================================
// src/db/connection.js — [P2] Abre la base de datos SQLite UNA sola vez para toda la app.
// =====================================================================================
// Sustituye a futuro-bd/db.js (que usaba node:sqlite; el enunciado pide better-sqlite3).
//
// ¿Por qué "una sola vez"?
//   Node guarda en caché cada módulo la primera vez que se hace require(). Este archivo se ejecuta
//   UNA vez; los siguientes require('../db/connection') reciben el MISMO objeto db ya abierto.
//   Abrir y cerrar el archivo en cada petición sería lento y podría dejar escrituras a medias.
//
// ¿Quién lo usa?
//   Solo src/models/ (a través de src/models/index.js) y src/db/migrate.js. Ni rutas ni controladores
//   ven nunca el objeto db: así el SQL está en un único sitio (la capa de modelos).
//
// better-sqlite3 es SÍNCRONO: las consultas devuelven el resultado directamente (sin await):
//   db.prepare('SELECT * FROM players WHERE player_id = ?').get(5)        -> una fila (objeto) o undefined
//   db.prepare('SELECT * FROM players WHERE position = ?').all('forward') -> array de filas
//   db.prepare('DELETE FROM players WHERE player_id = ?').run(5)          -> { changes, lastInsertRowid }
// Los "?" se rellenan con los argumentos. NUNCA se mete un dato del usuario en el texto SQL con `${...}`:
// el "?" hace que SQLite lo trate siempre como un VALOR y nunca como código (evita la inyección SQL).
// =====================================================================================

const Database = require('better-sqlite3');
const { DATABASE_FILE } = require('../config');

// Abre el archivo (si no existe, lo crea vacío: por eso hay que ejecutar "npm run db:reset" la primera vez).
const db = new Database(DATABASE_FILE);

// IMPRESCINDIBLE: SQLite trae las claves foráneas DESACTIVADAS por defecto (por compatibilidad con
// versiones antiguas). Sin esta línea, los REFERENCES, ON DELETE CASCADE y RESTRICT de las migraciones
// no harían nada. Se activa por conexión, y como solo hay una conexión, basta con hacerlo aquí.
db.pragma('foreign_keys = ON');

// [P2] Función SQL propia: unicode_lower(texto) = texto.toLowerCase() de JavaScript.
// ¿Por qué? lower() y LIKE de SQLite solo entienden mayúsculas/minúsculas en letras ASCII (a-z): para
// SQLite, 'Á' y 'á' son letras distintas, así que buscar "álex" NO encontraba a "Álex" (en la Práctica 1,
// con toLowerCase() de JavaScript, sí). Lo descubrimos probando búsquedas con tilde tras pasar a SQL.
// Con db.function() registramos una función de JavaScript que se puede llamar DENTRO del SQL:
//   WHERE unicode_lower(player_name) LIKE ?
// deterministic: true = misma entrada, misma salida (SQLite puede optimizar). null se queda en null.
db.function('unicode_lower', { deterministic: true }, (text) => (text === null ? null : String(text).toLowerCase()));

// (No activamos journal_mode = WAL a propósito: el proyecto vive en OneDrive y los archivos -wal/-shm
//  que crea WAL dan problemas de sincronización. El modo por defecto usa un archivo -journal temporal.)

module.exports = db;
