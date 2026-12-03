// models/teamsModel.js — [P2] equipos de la liga, en SQL. Sustituye a src/data/models/teams.js.
// Mismo patrón que playersModel.js: recibe `db`, prepara las sentencias una vez y devuelve los métodos.

module.exports = function createTeamsModel(db) {
    const stmts = {
        list: db.prepare('SELECT * FROM teams ORDER BY name ASC'),
        findById: db.prepare('SELECT * FROM teams WHERE team_id = ?'),
        insert: db.prepare('INSERT INTO teams (name, stadium, creation_date) VALUES (?, ?, ?)'),
        update: db.prepare('UPDATE teams SET name = ?, stadium = ?, creation_date = ? WHERE team_id = ?'),
        remove: db.prepare('DELETE FROM teams WHERE team_id = ?')
    };

    return {
        list: () => stmts.list.all(),
        findById: (id) => stmts.findById.get(id) ?? null,
        create: (d) => Number(stmts.insert.run(d.name, d.stadium, d.creationDate).lastInsertRowid),
        replace: (id, d) => { stmts.update.run(d.name, d.stadium, d.creationDate, id); },
        // Si el equipo aún tiene jugadores o partidos, el ON DELETE RESTRICT de la BD lo impide.
        // (El controlador ya lo comprueba antes y responde 409 con un mensaje claro.)
        remove: (id) => stmts.remove.run(id).changes > 0
    };
};
