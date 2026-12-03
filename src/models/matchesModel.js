// models/matchesModel.js — [P2] partidos y convocatorias (tablas matches y callups), en SQL.
// Sustituye a src/data/models/matches.js.

module.exports = function createMatchesModel(db) {

    // El partido + los nombres de los dos equipos. Es el MISMO JOIN dos veces con alias distintos
    // (h = home, a = away), porque matches apunta dos veces a teams.
    const SELECT_MATCH = `
        SELECT m.*, h.name AS home_name, a.name AS away_name
        FROM matches m
        JOIN teams h ON h.team_id = m.home_team_id
        JOIN teams a ON a.team_id = m.away_team_id`;

    const toParams = (d) => [
        d.date, d.location, d.homeTeamId, d.awayTeamId,
        d.homeGoals ?? null, d.awayGoals ?? null, d.callupPublished ? 1 : 0
    ];

    const stmts = {
        findById: db.prepare(`${SELECT_MATCH} WHERE m.match_id = ?`),
        insert: db.prepare(`
            INSERT INTO matches (match_date, location, home_team_id, away_team_id, home_goals, away_goals, callup_published)
            VALUES (?, ?, ?, ?, ?, ?, ?)`),
        update: db.prepare(`
            UPDATE matches
            SET match_date = ?, location = ?, home_team_id = ?, away_team_id = ?,
                home_goals = ?, away_goals = ?, callup_published = ?
            WHERE match_id = ?`),
        remove: db.prepare('DELETE FROM matches WHERE match_id = ?'),
        countByTeam: db.prepare('SELECT COUNT(*) FROM matches WHERE home_team_id = ? OR away_team_id = ?').pluck(),
        // Convocatoria: JOIN con players para tener nombre, posición y dorsal.
        // ORDER BY: primero los titulares ((role = 'starter') vale 1 o 0, DESC pone el 1 delante), luego por dorsal.
        getCallup: db.prepare(`
            SELECT c.role, p.player_id, p.player_name, p.position, p.shirt_number, p.injured
            FROM callups c
            JOIN players p ON p.player_id = c.player_id
            WHERE c.match_id = ?
            ORDER BY (c.role = 'starter') DESC, p.shirt_number ASC`),
        deleteCallup: db.prepare('DELETE FROM callups WHERE match_id = ?'),
        insertCallup: db.prepare('INSERT INTO callups (match_id, player_id, role) VALUES (?, ?, ?)'),
        countStarters: db.prepare("SELECT COUNT(*) FROM callups WHERE match_id = ? AND role = 'starter'").pluck()
    };

    // GET /api/matches?status=&teamId=&sort=&limit=
    function list({ status = null, teamId = null, sort = { column: 'match_date', dir: 'ASC' }, limit = null } = {}) {
        const where = [];
        const params = [];
        // status no es una columna: se deduce de los goles (NULL = no jugado). Aquí no hay "?" porque
        // los dos textos posibles los escribimos nosotros, no el usuario.
        if (status === 'upcoming') where.push('m.home_goals IS NULL');
        if (status === 'played') where.push('m.home_goals IS NOT NULL');
        if (teamId) {
            where.push('(m.home_team_id = ? OR m.away_team_id = ?)');   // el paréntesis importa al mezclar OR con AND
            params.push(teamId, teamId);
        }
        const sql = `${SELECT_MATCH}
            ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
            ORDER BY m.${sort.column} ${sort.dir}, m.match_id ${sort.dir}
            LIMIT ?`;
        params.push(limit ?? -1);
        return db.prepare(sql).all(...params);
    }

    // Guardar una convocatoria = borrar la anterior e insertar la nueva. Va en una TRANSACCIÓN:
    // si falla una inserción (p. ej. un jugador repetido), se deshace también el borrado y la
    // convocatoria antigua sigue intacta.
    const replaceCallup = db.transaction((matchId, players) => {
        stmts.deleteCallup.run(matchId);
        for (const { playerId, role } of players) stmts.insertCallup.run(matchId, playerId, role);
    });

    return {
        list,
        findById: (id) => stmts.findById.get(id) ?? null,
        create: (d) => Number(stmts.insert.run(...toParams(d)).lastInsertRowid),
        replace: (id, d) => { stmts.update.run(...toParams(d), id); },
        // La convocatoria se borra sola: callups.match_id tiene ON DELETE CASCADE.
        remove: (id) => stmts.remove.run(id).changes > 0,
        countByTeam: (teamId) => stmts.countByTeam.get(teamId, teamId),
        getCallup: (matchId) => stmts.getCallup.all(matchId),
        replaceCallup,
        countStarters: (matchId) => stmts.countStarters.get(matchId)
    };
};
