// models/standingsModel.js — [P2] clasificación de la liga (3 puntos ganar, 1 empatar, 0 perder).
// Sustituye a src/data/models/standings.js. No es una tabla: se CALCULA cada vez a partir de matches.
//
// Antes: un bucle JavaScript que recorría los partidos y sumaba en un objeto por equipo.
// Ahora: una sola consulta SQL (era justo la que estaba escrita en el comentario del archivo antiguo).

module.exports = function createStandingsModel(db) {
    // WITH results AS (...) es una CTE: una "tabla temporal con nombre" que solo existe en esta consulta.
    // Cada partido jugado aparece DOS veces en results: una desde el punto de vista del local y otra del
    // visitante (UNION ALL las junta). Así cada fila es "este equipo marcó gf y encajó ga".
    // Luego, por cada equipo (GROUP BY), se cuentan victorias, empates, derrotas y puntos.
    // LEFT JOIN para que también salgan los equipos que aún no han jugado (con todo a 0: COALESCE cambia NULL por 0).
    // (r.gf > r.ga) vale 1 si es verdad y 0 si no, así que SUM(...) cuenta cuántas veces se cumple.
    const stmt = db.prepare(`
        WITH results AS (
            SELECT home_team_id AS team_id, home_goals AS gf, away_goals AS ga FROM matches WHERE home_goals IS NOT NULL
            UNION ALL
            SELECT away_team_id AS team_id, away_goals AS gf, home_goals AS ga FROM matches WHERE home_goals IS NOT NULL
        )
        SELECT t.team_id,
               t.name,
               COUNT(r.team_id)                 AS played,
               COALESCE(SUM(r.gf > r.ga), 0)    AS won,
               COALESCE(SUM(r.gf = r.ga), 0)    AS drawn,
               COALESCE(SUM(r.gf < r.ga), 0)    AS lost,
               COALESCE(SUM(r.gf), 0)           AS goals_for,
               COALESCE(SUM(r.ga), 0)           AS goals_against,
               COALESCE(SUM(r.gf - r.ga), 0)    AS goal_difference,
               COALESCE(SUM(CASE WHEN r.gf > r.ga THEN 3 WHEN r.gf = r.ga THEN 1 ELSE 0 END), 0) AS points
        FROM teams t
        LEFT JOIN results r ON r.team_id = t.team_id
        GROUP BY t.team_id, t.name
        ORDER BY points DESC, goal_difference DESC, goals_for DESC, t.name ASC`);

    return { compute: () => stmt.all() };
};
