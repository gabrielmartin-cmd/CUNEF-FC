// config.js — configuración central de la app: TODOS los "ajustes" en un solo sitio.
// Cada valor se puede cambiar con una variable de entorno (process.env.X) sin tocar el código.
// Ejemplo en PowerShell:  $env:PORT = 4000; npm start
// Si la variable no existe se usa el valor por defecto que va detrás del ||.

const path = require('path');

// NODE_ENV=production indica que la app está publicada de verdad (no en tu ordenador).
const isProd = process.env.NODE_ENV === 'production';

// [P2] Carpeta raíz del proyecto (src/config.js -> sube un nivel). Las rutas relativas del .env
// se resuelven desde aquí, así "./app.db" es siempre CUNEF-FC/app.db, se lance node desde donde se lance.
const ROOT_DIR = path.join(__dirname, '..');

// [P2] Archivo de la base de datos SQLite, leído del .env (DATABASE_FILE=./app.db).
// ':memory:' es un caso especial: una BD temporal en RAM que desaparece al cerrar (la usan los tests).
function resolveDatabaseFile(value) {
    if (!value) {
        throw new Error('Falta DATABASE_FILE. Copia .env.example como .env (ver README) y arranca con npm start.');
    }
    return value === ':memory:' ? value : path.resolve(ROOT_DIR, value);
}

// En producción NO dejamos arrancar con el secreto de ejemplo: cualquiera que lo conozca
// (está en GitHub) podría fabricar tokens falsos y hacerse pasar por admin.
if (isProd && !process.env.JWT_SECRET) {
    throw new Error('Define JWT_SECRET antes de arrancar en producción.');
}

module.exports = {
    PORT: Number(process.env.PORT) || 3000,
    ROOT_DIR,                                                        // [P2]
    // [P2] Getter: se calcula al LEERLO (no al importar config.js). Así un script que no usa la BD
    // (p. ej. un test que solo mira el login) no falla aunque falte DATABASE_FILE.
    get DATABASE_FILE() { return resolveDatabaseFile(process.env.DATABASE_FILE); },
    // Clave secreta con la que el servidor FIRMA los tokens de sesión (ver middleware/auth.js).
    // Solo la conoce el servidor; por eso nadie puede modificar un token sin que se note.
    JWT_SECRET: process.env.JWT_SECRET || 'dev-only-secret-change-me',
    // Cuánto dura una sesión: pasadas 8 horas el token deja de valer y hay que volver a hacer login.
    JWT_EXPIRES_IN: '8h',
    OWN_TEAM_ID: Number(process.env.OWN_TEAM_ID) || 1,   // "nuestro club" (Home, plantilla, convocatorias)
    isProd
};
