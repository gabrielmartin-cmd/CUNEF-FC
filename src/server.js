// server.js — punto de entrada: importa la app ya configurada y la pone a escuchar.
// Es el archivo que ejecuta "npm start" (con --env-file=.env, ver package.json).

// [P2] ANTES de cargar la app comprobamos que la base de datos está creada. Los modelos preparan
// sus consultas SQL nada más cargarse (require('./app') -> rutas -> controladores -> modelos), y si las
// tablas no existen fallarían con un error poco claro ("no such table: players").
const db = require('./db/connection');
const hasSchema = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'").get();
if (!hasSchema) {
    console.error('La base de datos está vacía. Ejecuta primero:  npm run db:reset');
    process.exit(1);
}

const app = require('./app');
const { PORT } = require('./config');

// Abre el puerto y empieza a aceptar peticiones HTTP. El callback se ejecuta
// una vez el servidor está escuchando y muestra la URL en el terminal.
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
