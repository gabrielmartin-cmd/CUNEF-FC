// models/attendancesModel.js — [P2] asistencias a entrenamientos, en SQL.
// Sustituye a src/data/models/attendances.js.

module.exports = function createAttendancesModel(db) {

    // La asistencia + nombre del jugador + datos de la sesión. Antes lo hacía withDetails() buscando en
    // dos arrays; ahora son dos JOIN.
    const SELECT_ATTENDANCE = `
        SELECT a.*, p.player_name, s.session_date, s.start_time, s.type, s.location
        FROM attendances a
        JOIN players p           ON p.player_id = a.player_id
        JOIN training_sessions s ON s.session_id = a.session_id`;

    const toParams = (d) => [d.sessionId, d.playerId, d.status, d.reason ?? null];

    const stmts = {
        findById: db.prepare(`${SELECT_ATTENDANCE} WHERE a.attendance_id = ?`),
        findBySessionAndPlayer: db.prepare('SELECT * FROM attendances WHERE session_id = ? AND player_id = ?'),
        insert: db.prepare('INSERT INTO attendances (session_id, player_id, status, reason) VALUES (?, ?, ?, ?)'),
        update: db.prepare('UPDATE attendances SET session_id = ?, player_id = ?, status = ?, reason = ? WHERE attendance_id = ?'),
        remove: db.prepare('DELETE FROM attendances WHERE attendance_id = ?')
    };

    // GET /api/attendances?sessionId=&playerId=&status=&from=&to=
    function list({ playerId = null, sessionId = null, status = null, from = null, to = null } = {}) {
        const where = [];
        const params = [];
        if (playerId) { where.push('a.player_id = ?'); params.push(playerId); }
        if (sessionId) { where.push('a.session_id = ?'); params.push(sessionId); }
        if (status) { where.push('a.status = ?'); params.push(status); }
        if (from) { where.push('s.session_date >= ?'); params.push(from); }
        if (to) { where.push('s.session_date <= ?'); params.push(to); }
        const sql = `${SELECT_ATTENDANCE}
            ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
            ORDER BY s.session_date ASC, s.start_time ASC, p.player_name ASC`;
        return db.prepare(sql).all(...params);
    }

    return {
        list,
        findById: (id) => stmts.findById.get(id) ?? null,
        // Para el 409 "ya tiene asistencia en esta sesión" (la BD además lo protege con UNIQUE(session_id, player_id)).
        findBySessionAndPlayer: (sessionId, playerId) => stmts.findBySessionAndPlayer.get(sessionId, playerId) ?? null,
        create: (d) => Number(stmts.insert.run(...toParams(d)).lastInsertRowid),
        replace: (id, d) => { stmts.update.run(...toParams(d), id); },
        remove: (id) => stmts.remove.run(id).changes > 0
    };
};
