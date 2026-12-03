-- =====================================================================================
-- 001_init.sql — [P2] Primera migración: las tablas de los recursos de CUNEF FC.
-- =====================================================================================
-- ¿Qué es una MIGRACIÓN? Un archivo SQL numerado que describe UN cambio en la estructura de la BD.
-- src/db/migrate.js las aplica en orden (001, 002, ...) y apunta en la tabla schema_migrations cuáles
-- ya se han aplicado, para no repetirlas. Una migración ya aplicada NO se edita nunca: si hay que
-- cambiar algo, se crea otra (003_...). Así cualquier copia de la BD se puede poner al día.
--
-- Reglas de este esquema:
--   * Una tabla por recurso, columnas en snake_case (los modelos las traducen a camelCase para la API).
--   * Las restricciones repiten las reglas de los validadores (src/validators/). El validador da el
--     mensaje bonito (400); la BD es la ÚLTIMA barrera, por si algún día alguien escribe sin pasar por la API.
--   * Lo que depende de "hoy" (dob en el pasado, creationDate no futura, sesión no pasada) NO puede ir
--     en un CHECK: SQLite no deja usar date('now') dentro de un CHECK porque el resultado cambiaría con el
--     tiempo. Esas reglas viven solo en los validadores.
--   * Booleanos: SQLite no tiene tipo BOOLEAN, se guardan como INTEGER 0/1 con CHECK.
--   * Fechas: TEXT con el mismo formato que la API ('YYYY-MM-DD', 'HH:MM', 'YYYY-MM-DDTHH:MM').
--     El GLOB comprueba el formato ([0-9] = un dígito). Que la fecha exista (no 2026-02-31) lo mira el validador.
--   * INTEGER PRIMARY KEY AUTOINCREMENT: SQLite asigna el id y NUNCA reutiliza el de una fila borrada,
--     así la URL /api/players/19 de un jugador borrado no acaba apuntando a otro jugador distinto.
--
-- ON DELETE (qué pasa con las filas "hijas" al borrar la "padre"):
--   CASCADE  -> se borran también. Para datos que no tienen sentido sin su padre
--               (la asistencia de un jugador que ya no existe).
--   RESTRICT -> la BD prohíbe el borrado mientras haya hijas. Para datos importantes que no queremos
--               perder sin querer (un equipo con partidos). La API ya responde 409 antes de llegar aquí.
--   SET NULL -> la hija se queda, con la referencia vacía (lo usa 002_add_users.sql).
-- =====================================================================================

-- ---------- teams ----------
-- Los equipos de la liga. CUNEF FC es el team_id = 1 (OWN_TEAM_ID en src/config.js).
-- (futuro-bd tenía name UNIQUE, pero ningún validador lo comprueba: lo quitamos para no inventar reglas.)
CREATE TABLE teams (
    team_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
    stadium        TEXT    NOT NULL CHECK (length(stadium) BETWEEN 1 AND 100),
    creation_date  TEXT    NOT NULL CHECK (creation_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);

-- ---------- players (recurso PRINCIPAL) ----------
-- La plantilla. Cada jugador pertenece a UN equipo (relación N:1 con teams).
CREATE TABLE players (
    player_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    player_name   TEXT    NOT NULL CHECK (length(player_name) BETWEEN 1 AND 50),
    shirt_number  INTEGER NOT NULL CHECK (shirt_number BETWEEN 1 AND 99),
    position      TEXT    NOT NULL CHECK (position IN ('goalkeeper', 'defender', 'fullback', 'midfielder', 'forward')),
    dob           TEXT    NOT NULL CHECK (dob GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    height        INTEGER NOT NULL CHECK (height BETWEEN 140 AND 220),          -- cm
    weight        INTEGER NOT NULL CHECK (weight BETWEEN 40 AND 150),           -- kg
    goals         INTEGER NOT NULL CHECK (goals BETWEEN 0 AND 500),
    assists       INTEGER NOT NULL CHECK (assists BETWEEN 0 AND 500),
    appearances   INTEGER NOT NULL CHECK (appearances BETWEEN 0 AND 500),
    -- [P2] futuro-bd tenía aquí status ('available','injured'), pero la API usa injured: true/false.
    injured       INTEGER NOT NULL CHECK (injured IN (0, 1)),
    description   TEXT    CHECK (description IS NULL OR length(description) <= 300),
    -- RESTRICT: no se puede borrar un equipo que aún tiene jugadores (la API ya da 409 antes).
    team_id       INTEGER NOT NULL DEFAULT 1 REFERENCES teams(team_id) ON DELETE RESTRICT,
    -- Dos jugadores del mismo equipo no pueden llevar el mismo dorsal (el controlador lo traduce a 409).
    UNIQUE (team_id, shirt_number)
);

-- ---------- matches ----------
-- Partidos entre dos equipos (dos relaciones N:1 con teams: local y visitante).
-- El "status" (upcoming / played) NO se guarda: se deduce de si hay goles. Guardarlo sería repetir
-- información que podría contradecirse (status 'played' con goles NULL).
CREATE TABLE matches (
    match_id          INTEGER PRIMARY KEY AUTOINCREMENT,
    match_date        TEXT    NOT NULL CHECK (match_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]'),
    location          TEXT    NOT NULL CHECK (length(location) BETWEEN 1 AND 100),
    -- RESTRICT: borrar un equipo borraría su historial de partidos y cambiaría la clasificación.
    home_team_id      INTEGER NOT NULL REFERENCES teams(team_id) ON DELETE RESTRICT,
    away_team_id      INTEGER NOT NULL REFERENCES teams(team_id) ON DELETE RESTRICT,
    home_goals        INTEGER CHECK (home_goals BETWEEN 0 AND 50),               -- NULL = aún no jugado
    away_goals        INTEGER CHECK (away_goals BETWEEN 0 AND 50),
    callup_published  INTEGER NOT NULL DEFAULT 0 CHECK (callup_published IN (0, 1)),
    CHECK (home_team_id <> away_team_id),                                        -- un equipo no juega contra sí mismo
    CHECK ((home_goals IS NULL) = (away_goals IS NULL))                          -- resultado completo o vacío
);

-- ---------- callups (sub-recurso de matches: /api/matches/:id/callup) ----------
-- Convocatoria: qué jugadores van a un partido y si son titulares o suplentes.
-- Es una tabla intermedia de la relación N:M entre matches y players.
CREATE TABLE callups (
    callup_id  INTEGER PRIMARY KEY AUTOINCREMENT,
    -- CASCADE: sin partido, su convocatoria no significa nada.
    match_id   INTEGER NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    -- CASCADE: si el jugador deja de existir, sale de las convocatorias (antes lo hacía removeWhere en JS).
    player_id  INTEGER NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
    role       TEXT    NOT NULL CHECK (role IN ('starter', 'substitute')),
    UNIQUE (match_id, player_id)                                                 -- un jugador, una vez por partido
);

-- ---------- news ----------
-- Noticias del club. La columna author_id NO está aquí: apunta a users, que se crea en 002_add_users.sql.
CREATE TABLE news (
    news_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    title        TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    information  TEXT NOT NULL CHECK (length(information) BETWEEN 1 AND 2000),
    -- La fecha la pone la BD al insertar (UTC, formato ISO: 2026-12-03T15:30:00Z). Nunca viene del cliente.
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ---------- training_sessions ----------
-- Entrenamientos. created_by (quién la creó) también se añade en 002_add_users.sql.
CREATE TABLE training_sessions (
    session_id    INTEGER PRIMARY KEY AUTOINCREMENT,
    session_date  TEXT    NOT NULL CHECK (session_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    start_time    TEXT    NOT NULL CHECK (start_time GLOB '[0-2][0-9]:[0-5][0-9]'),
    location      TEXT    NOT NULL CHECK (length(location) BETWEEN 1 AND 100),
    type          TEXT    NOT NULL CHECK (type IN ('tactical', 'physical', 'recovery')),
    notes         TEXT    CHECK (notes IS NULL OR length(notes) <= 500),
    is_public     INTEGER NOT NULL CHECK (is_public IN (0, 1))                   -- 0 = solo jugadores y admin
);

-- ---------- attendances ----------
-- Asistencia de un jugador a una sesión (otra tabla intermedia N:M: players <-> training_sessions).
CREATE TABLE attendances (
    attendance_id  INTEGER PRIMARY KEY AUTOINCREMENT,
    -- CASCADE en las dos: una asistencia sin su sesión o sin su jugador no tiene sentido.
    session_id     INTEGER NOT NULL REFERENCES training_sessions(session_id) ON DELETE CASCADE,
    player_id      INTEGER NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
    status         TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'absent', 'injured')),
    reason         TEXT    CHECK (reason IS NULL OR length(reason) <= 300),
    CHECK (status <> 'absent' OR reason IS NOT NULL),                            -- si falta, tiene que decir por qué
    UNIQUE (session_id, player_id)                                               -- una asistencia por jugador y sesión
);

-- ---------- Índices ----------
-- Un índice es como el índice de un libro: acelera los WHERE / ORDER BY sobre esa columna.
-- (Los UNIQUE ya crean su propio índice, por eso no se repiten aquí.)
CREATE INDEX idx_players_position    ON players(position);           -- filtro ?position=
CREATE INDEX idx_matches_date        ON matches(match_date);         -- partidos ordenados por fecha
CREATE INDEX idx_matches_home        ON matches(home_team_id);       -- ?teamId= y clasificación
CREATE INDEX idx_matches_away        ON matches(away_team_id);
CREATE INDEX idx_sessions_date       ON training_sessions(session_date);  -- filtros ?from= &to=
CREATE INDEX idx_attendances_player  ON attendances(player_id);      -- "mis asistencias"
