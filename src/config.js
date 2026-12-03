// config.js — configuración central de la app: TODOS los "ajustes" en un solo sitio.
// Cada valor se puede cambiar con una variable de entorno (process.env.X) sin tocar el código.
// Ejemplo en PowerShell:  $env:PORT = 4000; npm start
// Si la variable no existe se usa el valor por defecto que va detrás del ||.
// [P2] Excepto los SECRETOS y la BD (JWT_SECRET, DATABASE_FILE): esos no tienen valor por defecto,
// tienen que venir del archivo .env (que "npm start" carga con node --env-file=.env).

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

// [P2] El secreto JWT viene SOLO del .env (regla del enunciado: "never from the code").
// En la Práctica 1 había aquí un valor por defecto ('dev-only-secret-change-me'): como el código está en
// GitHub, cualquiera que lo leyera podía firmar un token { role: 'admin' } válido para NUESTRO servidor.
// Ahora, si falta, es el de ejemplo de .env.example o es demasiado corto, el servidor NO arranca.
const EXAMPLE_SECRET = 'change-me';
const MIN_SECRET_LENGTH = 32;
function readJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret === EXAMPLE_SECRET || secret.length < MIN_SECRET_LENGTH) {
        throw new Error(
            `JWT_SECRET falta en .env o no es seguro (mínimo ${MIN_SECRET_LENGTH} caracteres, distinto de "${EXAMPLE_SECRET}").\n` +
            `Genera uno con:  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
        );
    }
    return secret;
}

module.exports = {
    PORT: Number(process.env.PORT) || 3000,
    ROOT_DIR,                                                        // [P2]
    // [P2] Getter: se calcula al LEERLO (no al importar config.js). Así un script que no usa la BD
    // (p. ej. un test que solo mira el login) no falla aunque falte DATABASE_FILE.
    get DATABASE_FILE() { return resolveDatabaseFile(process.env.DATABASE_FILE); },
    // Clave secreta con la que el servidor FIRMA los tokens de sesión (ver middleware/auth.js).
    // Solo la conoce el servidor; por eso nadie puede modificar un token sin que se note.
    // [P2] Getter (como DATABASE_FILE): se comprueba al usarlo, así "npm run db:reset" no lo necesita.
    get JWT_SECRET() { return readJwtSecret(); },
    // Cuánto dura una sesión: pasadas 8 horas el token deja de valer y hay que volver a hacer login.
    JWT_EXPIRES_IN: '8h',
    OWN_TEAM_ID: Number(process.env.OWN_TEAM_ID) || 1,   // "nuestro club" (Home, plantilla, convocatorias)
    isProd
};
