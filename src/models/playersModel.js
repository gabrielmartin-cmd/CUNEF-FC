// =====================================================================================
// models/playersModel.js — [P2] Modelo del recurso PRINCIPAL. Sustituye a src/data/models/players.js.
// =====================================================================================
// Mismos métodos que en la Práctica 1 (list, findById, create, replace, remove, countByTeam), así los
// controladores no cambian. Lo que cambia es el interior: antes .filter()/.sort() sobre un array,
// ahora una consulta SQL.
//
// PATRÓN DE TODOS LOS MODELOS: el archivo exporta una función que RECIBE la conexión `db` y devuelve
// los métodos. Quien la llama es src/models/index.js:  players: require('./playersModel')(db)
// Ventaja: el modelo no decide a qué BD se conecta (los tests le pasan una BD en memoria).
//
// SEGURIDAD: todos los VALORES van con "?". Lo único que se concatena al texto SQL son trozos
// escritos por nosotros (nombres de columna de una lista blanca, "AND", "ORDER BY"), nunca texto del usuario.
// =====================================================================================

const { OWN_TEAM_ID } = require('../config');

module.exports = function createPlayersModel(db) {

    // SELECT común: el jugador + el nombre de su equipo (JOIN). Antes lo hacía withTeam() buscando en data.teams.
    // LEFT JOIN y no JOIN: si por lo que sea no hubiera equipo, el jugador seguiría saliendo (team_name = NULL).
    const SELECT_PLAYER = `
        SELECT p.*, t.name AS team_name
        FROM players p
        LEFT JOIN teams t ON t.team_id = p.team_id`;

    // Datos validados (camelCase) -> valores para las columnas (snake_case).
    // better-sqlite3 NO acepta true/false: los booleanos se pasan como 1/0.
    const toParams = (d) => [
        d.name, d.shirtNumber, d.position, d.dob, d.height, d.weight,
        d.goals, d.assists, d.appearances, d.injured ? 1 : 0, d.description ?? null, d.teamId ?? OWN_TEAM_ID
    ];

    // Sentencias fijas: se "preparan" UNA vez (SQLite las analiza y las deja listas) y se reutilizan.
    const stmts = {
        findById: db.prepare(`${SELECT_PLAYER} WHERE p.player_id = ?`),
        insert: db.prepare(`
            INSERT INTO players (player_name, shirt_number, position, dob, height, weight,
                                 goals, assists, appearances, injured, description, team_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
        update: db.prepare(`
            UPDATE players
            SET player_name = ?, shirt_number = ?, position = ?, dob = ?, height = ?, weight = ?,
                goals = ?, assists = ?, appearances = ?, injured = ?, description = ?, team_id = ?
            WHERE player_id = ?`),
        remove: db.prepare('DELETE FROM players WHERE player_id = ?'),
        countByTeam: db.prepare('SELECT COUNT(*) FROM players WHERE team_id = ?').pluck(),   // pluck: devuelve el número, no { 'COUNT(*)': n }
        findByShirt: db.prepare('SELECT player_id FROM players WHERE team_id = ? AND shirt_number = ?').pluck()
    };

    // ---------- Endpoint FILTRADO: GET /api/players?search=&position=&injured=&sort=&limit= ----------
    // Antes:  data.players.filter(...).filter(...).sort(...)
    // Ahora:  WHERE ... AND ... ORDER BY ... LIMIT ...   (el filtrado lo hace SQLite, no JavaScript)
    function list({ search = null, position = null, injured = null, sort = { column: 'player_name', dir: 'ASC' }, limit = null } = {}) {
        const where = [];     // trozos de WHERE (texto NUESTRO)
        const params = [];    // valores del usuario, en el mismo orden que los "?"

        if (search) {
            // LIKE '%cap%' = "contiene cap". `search` ya viene en minúsculas (parseSearchQuery).
            // unicode_lower() pasa el nombre a minúsculas CON tildes (Á -> á): el LIKE de SQLite solo lo hace
            // con letras a-z, y "álex" no encontraba a "Álex" (ver src/db/connection.js).
            // % y _ son comodines de LIKE: si el usuario escribe "%", lo "escapamos" con \ para que se busque
            // el carácter tal cual y no signifique "cualquier cosa".
            const escaped = search.replace(/[\\%_]/g, (c) => `\\${c}`);
            where.push("unicode_lower(p.player_name) LIKE ? ESCAPE '\\'");
            params.push(`%${escaped}%`);
        }
        if (position) {
            where.push('p.position = ?');
            params.push(position);
        }
        if (injured !== null) {
            where.push('p.injured = ?');
            params.push(injured ? 1 : 0);
        }

        // ORDER BY no admite "?" (es un nombre de columna, no un valor). Es seguro porque sort.column sale de
        // la lista blanca SORTS del controlador (parseSort) y sort.dir solo puede ser 'ASC' o 'DESC'.
        // El segundo criterio (nombre) deshace empates, igual que hacía byColumns().
        const sql = `${SELECT_PLAYER}
            ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
            ORDER BY p.${sort.column} ${sort.dir}, p.player_name ASC
            LIMIT ?`;
        params.push(limit ?? -1);   // LIMIT -1 = sin límite en SQLite
        return db.prepare(sql).all(...params);
    }

    // null si no existe (antes devolvía undefined). El controlador responde 404.
    const findById = (id) => stmts.findById.get(id) ?? null;

    // Devuelve el id nuevo: lastInsertRowid es el id que SQLite acaba de asignar (AUTOINCREMENT).
    // (BigInt -> Number: better-sqlite3 lo da como número normal si es pequeño, Number() lo asegura.)
    const create = (d) => Number(stmts.insert.run(...toParams(d)).lastInsertRowid);

    // PUT = sustitución completa: se escriben TODAS las columnas.
    const replace = (id, d) => { stmts.update.run(...toParams(d), id); };

    // Antes había que borrar a mano asistencias y convocatorias (removeWhere). Ahora lo hace la BD:
    // attendances.player_id y callups.player_id tienen ON DELETE CASCADE (ver migrations/001_init.sql).
    // changes = cuántas filas se borraron (0 si no existía).
    const remove = (id) => stmts.remove.run(id).changes > 0;

    const countByTeam = (teamId) => stmts.countByTeam.get(teamId);

    // [P2] Nuevo: ¿quién lleva ya este dorsal en este equipo? (para responder 409 con un mensaje claro
    // antes de que salte el UNIQUE(team_id, shirt_number) de la BD). Devuelve el player_id o null.
    const findIdByShirtNumber = (teamId, shirtNumber) => stmts.findByShirt.get(teamId, shirtNumber) ?? null;

    // ---------- GET /api/players/stats — calculado en SQL (COUNT, SUM, AVG, GROUP BY) ----------
    // Antes: se traían TODOS los jugadores y se sumaban con reduce() en JavaScript.
    // Ahora: SQLite hace las cuentas y solo devuelve los resultados.
    const statsStmts = {
        // Una sola fila con todos los totales.
        // La edad se calcula en SQL: años de diferencia, menos 1 si este año aún no ha sido su cumpleaños
        // (la comparación (a < b) vale 1 si es verdad y 0 si no).
        totals: db.prepare(`
            SELECT COUNT(*)                       AS total,
                   COALESCE(SUM(injured), 0)      AS injured,
                   COALESCE(SUM(goals), 0)        AS total_goals,
                   COALESCE(SUM(assists), 0)      AS total_assists,
                   AVG(goals)                     AS average_goals,
                   AVG( (strftime('%Y', 'now', 'localtime') - strftime('%Y', dob))
                        - (strftime('%m-%d', 'now', 'localtime') < strftime('%m-%d', dob)) ) AS average_age
            FROM players`),
        // Una fila por posición: [{ position: 'forward', n: 7 }, ...]
        byPosition: db.prepare('SELECT position, COUNT(*) AS n FROM players GROUP BY position'),
        // Líderes: el que más tiene; en caso de empate, el primero por nombre.
        leader: {
            goals: db.prepare('SELECT player_id, player_name, goals AS value FROM players ORDER BY goals DESC, player_name ASC LIMIT 1'),
            assists: db.prepare('SELECT player_id, player_name, assists AS value FROM players ORDER BY assists DESC, player_name ASC LIMIT 1'),
            appearances: db.prepare('SELECT player_id, player_name, appearances AS value FROM players ORDER BY appearances DESC, player_name ASC LIMIT 1')
        }
    };

    function stats() {
        return {
            totals: statsStmts.totals.get(),
            byPosition: statsStmts.byPosition.all(),
            leaders: {
                goals: statsStmts.leader.goals.get() ?? null,
                assists: statsStmts.leader.assists.get() ?? null,
                appearances: statsStmts.leader.appearances.get() ?? null
            }
        };
    }

    return { list, findById, create, replace, remove, countByTeam, findIdByShirtNumber, stats };
};
