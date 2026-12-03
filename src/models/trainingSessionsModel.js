// models/trainingSessionsModel.js — [P2] sesiones de entrenamiento, en SQL.
// Sustituye a src/data/models/trainingSessions.js.
const { OWN_TEAM_ID } = require('../config');

module.exports = function createTrainingSessionsModel(db) {

    const toParams = (d) => [d.date, d.startTime, d.location, d.type, d.notes ?? null, d.isPublic ? 1 : 0];

    const stmts = {
        findById: db.prepare('SELECT * FROM training_sessions WHERE session_id = ?'),
        insert: db.prepare(`
            INSERT INTO training_sessions (session_date, start_time, location, type, notes, is_public, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?)`),
        // INSERT ... SELECT: una asistencia 'pending' para CADA jugador de nuestro equipo, en una sola sentencia
        // (antes era un bucle for con push). El primer ? es la sesión nueva, el segundo el equipo.
        insertPendingAttendances: db.prepare(`
            INSERT INTO attendances (session_id, player_id, status, reason)
            SELECT ?, player_id, 'pending', NULL FROM players WHERE team_id = ?`),
        update: db.prepare(`
            UPDATE training_sessions
            SET session_date = ?, start_time = ?, location = ?, type = ?, notes = ?, is_public = ?
            WHERE session_id = ?`),
        remove: db.prepare('DELETE FROM training_sessions WHERE session_id = ?')
    };

    // GET /api/training-sessions?from=&to=&type=&sort=&limit=
    function list({ from = null, to = null, type = null, onlyPublic = false, sort = { column: 'session_date', dir: 'ASC' }, limit = null } = {}) {
        const where = [];
        const params = [];
        // Las fechas 'YYYY-MM-DD' se pueden comparar como texto: '2026-12-01' < '2026-12-15'.
        if (from) { where.push('session_date >= ?'); params.push(from); }
        if (to) { where.push('session_date <= ?'); params.push(to); }
        if (type) { where.push('type = ?'); params.push(type); }
        if (onlyPublic) where.push('is_public = 1');           // visitantes y fans: solo las públicas
        const sql = `SELECT * FROM training_sessions
            ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
            ORDER BY ${sort.column} ${sort.dir}, start_time ${sort.dir}
            LIMIT ?`;
        params.push(limit ?? -1);
        return db.prepare(sql).all(...params);
    }

    // Crear una sesión = 2 escrituras (la sesión + sus asistencias). TRANSACCIÓN: o las dos o ninguna,
    // para que nunca quede una sesión sin asistencias si algo falla a mitad.
    const create = db.transaction((d, createdBy) => {
        const sessionId = Number(stmts.insert.run(...toParams(d), createdBy).lastInsertRowid);
        stmts.insertPendingAttendances.run(sessionId, OWN_TEAM_ID);
        return sessionId;
    });

    return {
        list,
        findById: (id) => stmts.findById.get(id) ?? null,
        create,
        replace: (id, d) => { stmts.update.run(...toParams(d), id); },
        // Sus asistencias se borran solas: attendances.session_id tiene ON DELETE CASCADE.
        remove: (id) => stmts.remove.run(id).changes > 0
    };
};
