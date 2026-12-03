// playersController.js — lógica de /api/players (recurso PRINCIPAL).
// Cada handler sigue los mismos pasos: leer/validar la petición -> pedir al modelo -> responder.
const models = require('../models');   // [P2] antes: require('../data/store') (arrays en memoria)
const { validatePlayer, POSITIONS } = require('../validators/playerValidator');
const { OWN_TEAM_ID } = require('../config');
const {
    toId, notFound, conflict, validationError,
    parseSearchQuery, parseEnumQuery, parseBoolQuery, parseLimitQuery, parseSort
} = require('../utils');

// ?sort= admitidos (nombre en la API -> columna guardada)
const SORTS = { name: 'player_name', goals: 'goals', assists: 'assists', appearances: 'appearances', shirtNumber: 'shirt_number' };

function ageFrom(dob) {
    const b = new Date(dob), n = new Date();
    let age = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) age--;
    return age;
}

// fila guardada (snake_case) -> JSON de la API (camelCase)
const mapPlayer = (r) => ({
    id: r.player_id,
    name: r.player_name,
    shirtNumber: r.shirt_number,
    position: r.position,
    dob: r.dob,
    age: ageFrom(r.dob),
    height: r.height,
    weight: r.weight,
    goals: r.goals,
    assists: r.assists,
    appearances: r.appearances,
    injured: r.injured === 1,           // [P2] SQLite guarda 1/0; la API sigue devolviendo true/false
    description: r.description,
    teamId: r.team_id,
    teamName: r.team_name
});

function findOr404(rawId) {
    const id = toId(rawId);                       // "12" -> 12 ; "abc" -> null
    const row = id && models.players.findById(id);
    if (!row) throw notFound('Player not found');
    return row;
}

// Valida el body y, además, que el equipo exista. Lanza 400 con TODOS los errores juntos.
function validateBody(body) {
    const { valid, errors, data } = validatePlayer(body);
    if (data.teamId && !models.teams.findById(data.teamId)) errors.push({ field: 'teamId', message: 'teamId does not match any team' });
    if (!valid || errors.length) throw validationError(errors);
    return data;
}

// [P2] 409 si otro jugador del mismo equipo ya lleva ese dorsal. La BD también lo impide con
// UNIQUE(team_id, shirt_number), pero así el cliente recibe un mensaje claro en vez de uno genérico.
// `exceptId`: en un PUT el propio jugador puede conservar su dorsal.
function checkShirtNumber(data, exceptId = null) {
    const ownerId = models.players.findIdByShirtNumber(data.teamId ?? OWN_TEAM_ID, data.shirtNumber);
    if (ownerId && ownerId !== exceptId) throw conflict(`Shirt number ${data.shirtNumber} is already taken in this team`);
}

// GET /api/players?search=&position=&injured=&sort=&limit=   (endpoint FILTRADO; los filtros se combinan)
function listPlayers(req, res) {
    const filters = {
        search: parseSearchQuery(req.query.search),
        position: parseEnumQuery(req.query.position, POSITIONS, 'position'),
        injured: parseBoolQuery(req.query.injured, 'injured'),
        sort: parseSort(req.query.sort, SORTS, 'name'),
        limit: parseLimitQuery(req.query.limit)
    };
    res.json(models.players.list(filters).map(mapPlayer));      // array, puede estar vacío
}

// GET /api/players/stats — resumen calculado EN CADA PETICIÓN (no se guarda en ningún sitio).
// [P2] Antes: traía todos los jugadores y sumaba con reduce() en JavaScript.
//      Ahora: las cuentas las hace SQLite (COUNT, SUM, AVG, GROUP BY en playersModel.stats()) y aquí
//      solo damos forma al JSON. El contrato de la respuesta es EXACTAMENTE el mismo que en la Práctica 1.
function getStats(req, res) {
    const { totals, byPosition, leaders } = models.players.stats();
    const round1 = (n) => (n === null ? 0 : Math.round(n * 10) / 10);   // AVG de 0 filas = NULL -> 0
    const mapLeader = (l) => l && { id: l.player_id, name: l.player_name, value: l.value };

    // GROUP BY solo devuelve las posiciones que tienen jugadores; las demás se rellenan con 0
    // para que el JSON tenga siempre las 5 claves.
    const countByPosition = Object.fromEntries(POSITIONS.map((pos) => [pos, 0]));
    for (const row of byPosition) countByPosition[row.position] = row.n;

    res.json({
        total: totals.total,
        injured: totals.injured,
        available: totals.total - totals.injured,
        averageAge: round1(totals.average_age),
        totalGoals: totals.total_goals,
        totalAssists: totals.total_assists,
        averageGoals: round1(totals.average_goals),
        byPosition: countByPosition,
        leaders: { goals: mapLeader(leaders.goals), assists: mapLeader(leaders.assists), appearances: mapLeader(leaders.appearances) }
    });
}

// GET /api/players/:id
function getPlayer(req, res) {
    res.json(mapPlayer(findOr404(req.params.id)));
}

// POST /api/players  -> 201 + cabecera Location con la URL del nuevo jugador
function createPlayer(req, res) {
    const data = validateBody(req.body);
    checkShirtNumber(data);                                        // [P2] 409 si el dorsal está cogido
    const id = models.players.create(data);
    res.status(201).location(`/api/players/${id}`).json(mapPlayer(models.players.findById(id)));
}

// PUT /api/players/:id  -> sustituye el jugador entero (por eso se validan todos los campos)
function replacePlayer(req, res) {
    const current = findOr404(req.params.id);
    const data = validateBody(req.body);
    checkShirtNumber(data, current.player_id);                     // [P2] puede conservar SU dorsal
    models.players.replace(current.player_id, data);
    res.json(mapPlayer(models.players.findById(current.player_id)));
}

// DELETE /api/players/:id  -> 204 sin cuerpo
// [P2] Sus asistencias y convocatorias las borra la BD (ON DELETE CASCADE). Si el jugador tiene cuenta de
// usuario, la BD lo impide (RESTRICT) y el gestor de errores de app.js responde 409.
function deletePlayer(req, res) {
    const current = findOr404(req.params.id);
    models.players.remove(current.player_id);
    res.status(204).end();
}

// [P2 · Parte C] SORTS también se exporta: /api/options lo usa para llenar el <select> de ordenación.
module.exports = { listPlayers, getStats, getPlayer, createPlayer, replacePlayer, deletePlayer, SORTS };
