// =====================================================================================
// src/db/migrate.js — [P2] Aplica las migraciones pendientes (y, con --reset, rehace la BD).
// =====================================================================================
// Uso (scripts de package.json):
//   npm run db:migrate  -> aplica SOLO las migraciones de migrations/ que aún no se hayan aplicado.
//                          No borra nada: es lo que se haría en una BD con datos reales.
//   npm run db:reset    -> borra el archivo de la BD, aplica TODAS las migraciones y carga seed.sql.
//                          Es lo primero que hay que ejecutar tras clonar el repo.
//
// ¿Cómo sabe qué migraciones faltan?
//   Guarda en la tabla schema_migrations el nombre de cada archivo ya aplicado. Al arrancar, lee
//   migrations/, ordena los archivos por nombre (001_, 002_, ...) y ejecuta los que no estén en la tabla.
//
// También exporta migrate() y seed() para que los tests puedan montar una BD en memoria (':memory:').
// =====================================================================================

const fs = require('fs');
const path = require('path');
const { ROOT_DIR } = require('../config');

const MIGRATIONS_DIR = path.join(ROOT_DIR, 'migrations');
const SEED_FILE = path.join(ROOT_DIR, 'seed.sql');

// Solo cuentan los archivos con el formato NNN_nombre.sql (así un README o un .bak no se ejecutan).
const MIGRATION_NAME = /^\d{3}_[\w-]+\.sql$/;

// Aplica las migraciones pendientes sobre la conexión `db`. Devuelve los nombres de las aplicadas.
function migrate(db) {
    // La tabla de control. IF NOT EXISTS porque la primera vez no existe y las siguientes sí.
    db.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            name        TEXT PRIMARY KEY,
            applied_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
        )`);

    const applied = new Set(db.prepare('SELECT name FROM schema_migrations').pluck().all());
    const pending = fs.readdirSync(MIGRATIONS_DIR)
        .filter((f) => MIGRATION_NAME.test(f))
        .sort()                                   // '001_...' < '002_...': por eso los números llevan ceros delante
        .filter((f) => !applied.has(f));

    const markApplied = db.prepare('INSERT INTO schema_migrations (name) VALUES (?)');

    for (const file of pending) {
        const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
        // TRANSACCIÓN: o se aplica la migración entera Y se anota, o no se hace nada.
        // Si la línea 30 de una migración falla, las 29 anteriores se deshacen (ROLLBACK) y la BD
        // no se queda a medias. db.transaction(fn) devuelve una función que hace BEGIN / COMMIT / ROLLBACK sola.
        db.transaction(() => {
            db.exec(sql);                         // exec: ejecuta un texto con VARIAS sentencias SQL
            markApplied.run(file);
        })();
    }
    return pending;
}

// Carga los datos de ejemplo (también en una transacción: todo o nada).
function seed(db) {
    const sql = fs.readFileSync(SEED_FILE, 'utf8');
    db.transaction(() => db.exec(sql))();
}

// Borra el archivo de la BD (y el -journal, si quedó alguno) ANTES de abrir la conexión.
function deleteDatabaseFile(file) {
    if (file === ':memory:') return;
    for (const f of [file, `${file}-journal`]) {
        if (fs.existsSync(f)) fs.rmSync(f);
    }
}

// ---------- Ejecución desde la línea de comandos (npm run db:migrate / db:reset) ----------
// require.main === module es true solo si este archivo se ejecuta directamente con "node src/db/migrate.js",
// y false si otro archivo hace require('./migrate') (los tests): así importarlo no borra nada.
if (require.main === module) {
    const { DATABASE_FILE } = require('../config');
    const reset = process.argv.includes('--reset');

    try {
        // OJO al orden: hay que borrar el archivo ANTES del require de connection.js,
        // porque ese require es el que lo abre (y en Windows no se puede borrar un archivo abierto).
        if (reset) deleteDatabaseFile(DATABASE_FILE);
        const db = require('./connection');

        const done = migrate(db);
        console.log(done.length ? `Migraciones aplicadas: ${done.join(', ')}` : 'No hay migraciones pendientes.');

        if (reset) {
            seed(db);
            console.log('Datos de ejemplo cargados (seed.sql).');
        }
        db.close();
        console.log(`Base de datos lista: ${DATABASE_FILE}`);
    } catch (err) {
        console.error(`Error al preparar la base de datos: ${err.message}`);
        process.exitCode = 1;                     // código de salida != 0 -> npm muestra que el script falló
    }
}

module.exports = { migrate, seed };
