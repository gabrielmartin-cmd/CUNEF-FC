-- =====================================================================================
-- seed.sql — [P2] Datos de ejemplo. Sustituye a src/data/seed.js (los arrays en memoria).
-- =====================================================================================
-- Se ejecuta UNA vez, después de todas las migraciones, con "npm run db:reset".
-- Son los mismos datos que había en src/data/seed.js, ahora en SQL.
--
-- FECHAS RELATIVAS A HOY: igual que en seed.js, los partidos y entrenos se colocan "dentro de N días"
-- o "hace N días", para que siempre haya próximos partidos y entrenos, se haga el reset cuando se haga.
--   date('now', 'localtime', '+5 days')  -> 'YYYY-MM-DD' dentro de 5 días (hora local, no UTC)
--   ... || 'T16:00'                       -> || es concatenar texto en SQL: 'YYYY-MM-DDT16:00'
--
-- USUARIOS DEMO (SOLO desarrollo): todos con la contraseña  cunef2026
-- Lo que se guarda es su hash bcrypt, generado con:
--   node -e "console.log(require('bcryptjs').hashSync('cunef2026', 10))"
-- =====================================================================================

-- ---------- teams (CUNEF FC tiene que ser el 1: OWN_TEAM_ID) ----------
INSERT INTO teams (team_id, name, stadium, creation_date) VALUES
    (1, 'CUNEF FC',                       'Campos de Fútbol Ganapanes',     '2025-06-01'),
    (2, 'ICADE',                          'Campus ICADE',                   '2010-09-01'),
    (3, 'Universidad Politécnica',        'Campus Universidad Politécnica', '2008-09-01'),
    (4, 'Universidad Francisco Victoria', 'Campus Francisco Victoria',      '2012-09-01'),
    (5, 'Universidad de Comillas',        'Campus Comillas',                '2009-09-01'),
    (6, 'ESIC',                           'Campus ESIC',                    '2011-09-01'),
    (7, 'IE',                             'Campus IE',                      '2013-09-01');

-- ---------- players (todos de CUNEF FC; injured: 0 = disponible, 1 = lesionado) ----------
-- Variedad a propósito para que los filtros (?position, ?injured, ?search) y /stats den resultados con sentido.
INSERT INTO players (player_id, player_name, shirt_number, position, dob, height, weight, goals, assists, appearances, injured, description, team_id) VALUES
    (1,  'Antony', 1,  'goalkeeper', '2008-03-14', 186, 80, 0,  0, 9,  0, 'An exceptional goalkeeper known for his shot-stopping ability and clutch performances.', 1),
    (2,  'Rubén',  13, 'goalkeeper', '2006-07-02', 183, 77, 0,  0, 1,  0, 'Reliable second goalkeeper with great command of the area.', 1),
    (3,  'Dani',   2,  'defender',   '2005-11-20', 184, 78, 0,  1, 10, 0, 'Commanding centre-back who leads the defensive line.', 1),
    (4,  'Álex',   3,  'fullback',   '2006-01-09', 177, 70, 1,  3, 9,  0, 'Left fullback with endless stamina.', 1),
    (5,  'Marcos', 4,  'defender',   '2005-05-30', 188, 83, 2,  0, 10, 0, 'Aerial threat on both boxes.', 1),
    (6,  'Hugo',   5,  'defender',   '2006-09-12', 181, 74, 0,  0, 6,  1, 'Composed ball-playing defender.', 1),
    (7,  'Nico',   6,  'midfielder', '2005-02-18', 176, 69, 2,  4, 10, 0, 'Holding midfielder who breaks up play.', 1),
    (8,  'Iván',   8,  'midfielder', '2006-04-25', 174, 68, 3,  5, 10, 0, 'Box-to-box engine of the team.', 1),
    (9,  'Sergio', 10, 'midfielder', '2005-08-07', 178, 71, 6,  7, 10, 0, 'Creative playmaker with an eye for the final pass.', 1),
    (10, 'Leo',    14, 'midfielder', '2006-12-01', 172, 66, 1,  2, 7,  0, 'Energetic winger turned midfielder.', 1),
    (11, 'Adri',   16, 'midfielder', '2007-06-16', 175, 67, 0,  1, 5,  0, 'Promising academy midfielder.', 1),
    (12, 'Gabo',   22, 'fullback',   '2007-02-11', 179, 72, 3,  8, 10, 0, 'A relentless fullback known for his speed and vision on the field.', 1),
    (13, 'Capi',   9,  'forward',    '2005-10-05', 181, 75, 15, 4, 10, 0, 'A talented forward and the team''s captain, known for his leadership and goal-scoring ability.', 1),
    (14, 'Pau',    11, 'forward',    '2006-03-22', 175, 69, 6,  3, 9,  0, 'Quick forward who stretches defences.', 1),
    (15, 'Bruno',  7,  'forward',    '2005-07-19', 177, 70, 5,  5, 9,  0, 'Left-footed winger with a great dribble.', 1),
    (16, 'Raúl',   17, 'forward',    '2007-01-28', 180, 73, 2,  1, 6,  0, 'Strong target man off the bench.', 1),
    (17, 'Mateo',  19, 'forward',    '2007-05-03', 173, 65, 1,  2, 4,  0, 'Young striker with a bright future.', 1),
    (18, 'Jorge',  20, 'forward',    '2006-11-14', 182, 76, 1,  0, 3,  0, 'Physical forward, strong in the air.', 1);
-- (OJO: dentro de un texto SQL, la comilla simple se escribe doble: team''s)

-- ---------- users (password_hash = bcrypt de 'cunef2026') ----------
-- Los player van enlazados a su ficha: Capi (13) y Gabo (12).
INSERT INTO users (user_id, name, email, password_hash, role, player_id) VALUES
    (1, 'Admin CUNEF FC', 'admin@cunef.edu', '$2a$10$bIfjQADN2BoDzor4GdUL4O/Gaaeayd8Q/1158yTuR4v7PcgC4lhDW', 'admin',  NULL),
    (2, 'Capi',           'capi@cunef.edu',  '$2a$10$bIfjQADN2BoDzor4GdUL4O/Gaaeayd8Q/1158yTuR4v7PcgC4lhDW', 'player', 13),
    (3, 'Gabo',           'gabo@cunef.edu',  '$2a$10$bIfjQADN2BoDzor4GdUL4O/Gaaeayd8Q/1158yTuR4v7PcgC4lhDW', 'player', 12),
    (4, 'Aficionado',     'fan@cunef.edu',   '$2a$10$bIfjQADN2BoDzor4GdUL4O/Gaaeayd8Q/1158yTuR4v7PcgC4lhDW', 'fan',    NULL);

-- ---------- matches (home_goals/away_goals NULL = aún no jugado; location = estadio del local) ----------
-- 12 jugados (para la clasificación y ?status=played) y 5 próximos (?status=upcoming).
INSERT INTO matches (match_id, match_date, location, home_team_id, away_team_id, home_goals, away_goals, callup_published) VALUES
    (1,  date('now', 'localtime', '-56 days') || 'T16:00', 'Campos de Fútbol Ganapanes',     1, 7, 4, 0, 0),
    (2,  date('now', 'localtime', '-56 days') || 'T12:00', 'Campus ICADE',                   2, 5, 2, 1, 0),
    (3,  date('now', 'localtime', '-49 days') || 'T16:00', 'Campus Francisco Victoria',      4, 1, 2, 2, 0),
    (4,  date('now', 'localtime', '-49 days') || 'T12:00', 'Campus Universidad Politécnica', 3, 6, 1, 1, 0),
    (5,  date('now', 'localtime', '-42 days') || 'T16:00', 'Campos de Fútbol Ganapanes',     1, 6, 3, 1, 0),
    (6,  date('now', 'localtime', '-42 days') || 'T12:00', 'Campus IE',                      7, 3, 0, 3, 0),
    (7,  date('now', 'localtime', '-35 days') || 'T16:00', 'Campos de Fútbol Ganapanes',     1, 5, 2, 1, 0),
    (8,  date('now', 'localtime', '-35 days') || 'T12:00', 'Campus ICADE',                   2, 6, 3, 0, 0),
    (9,  date('now', 'localtime', '-28 days') || 'T16:00', 'Campus Universidad Politécnica', 3, 1, 1, 2, 0),
    (10, date('now', 'localtime', '-28 days') || 'T12:00', 'Campus Francisco Victoria',      4, 2, 1, 1, 0),
    (11, date('now', 'localtime', '-21 days') || 'T16:00', 'Campos de Fútbol Ganapanes',     1, 2, 1, 1, 0),
    (12, date('now', 'localtime', '-21 days') || 'T12:00', 'Campus ESIC',                    6, 7, 2, 0, 0),
    -- próximos: el 13 es el próximo de CUNEF y ya tiene la convocatoria publicada
    (13, date('now', 'localtime', '+5 days')  || 'T16:00', 'Campos de Fútbol Ganapanes',     1, 4, NULL, NULL, 1),
    (14, date('now', 'localtime', '+5 days')  || 'T12:00', 'Campus ICADE',                   2, 6, NULL, NULL, 0),
    (15, date('now', 'localtime', '+12 days') || 'T18:30', 'Campus Universidad Politécnica', 3, 1, NULL, NULL, 0),
    (16, date('now', 'localtime', '+12 days') || 'T12:00', 'Campus IE',                      7, 5, NULL, NULL, 0),
    (17, date('now', 'localtime', '+19 days') || 'T15:00', 'Campos de Fútbol Ganapanes',     1, 5, NULL, NULL, 0);

-- ---------- callups: convocatoria del partido 13 (11 titulares + 5 suplentes) ----------
-- INSERT ... SELECT: en vez de escribir 16 filas a mano, las sacamos de una consulta sobre players.
INSERT INTO callups (match_id, player_id, role)
    SELECT 13, player_id, 'starter'    FROM players WHERE player_id IN (1, 12, 3, 5, 4, 7, 8, 9, 13, 14, 15);
INSERT INTO callups (match_id, player_id, role)
    SELECT 13, player_id, 'substitute' FROM players WHERE player_id IN (2, 10, 11, 16, 17);

-- ---------- training_sessions (is_public: 1 = la ven también visitantes y fans; created_by = admin) ----------
INSERT INTO training_sessions (session_id, session_date, start_time, location, type, notes, is_public, created_by) VALUES
    (1, date('now', 'localtime', '-3 days'),  '19:00', 'Campos de Fútbol Ganapanes', 'recovery', 'Light jog, stretching and ice baths after the weekend.', 0, 1),
    (2, date('now', 'localtime', '+1 days'),  '19:00', 'Campos de Fútbol Ganapanes', 'tactical', 'Pressing triggers and set pieces ahead of the next match.', 1, 1),
    (3, date('now', 'localtime', '+3 days'),  '18:30', 'Gimnasio CUNEF',             'physical', 'Strength circuit + speed work. Bring gym clothes.', 0, 1),
    (4, date('now', 'localtime', '+7 days'),  '19:00', 'Campos de Fútbol Ganapanes', 'tactical', 'Open session: build-up play against a low block.', 1, 1),
    (5, date('now', 'localtime', '+10 days'), '19:00', 'Campos de Fútbol Ganapanes', 'recovery', 'Recovery session the day before the away match.', 0, 1);

-- ---------- attendances: una por jugador y sesión (5 sesiones x 18 jugadores = 90 filas) ----------
-- seed.js lo hacía con dos bucles for. En SQL, CROSS JOIN combina cada sesión con cada jugador,
-- y CASE elige el estado (como un if/else dentro de la consulta):
--   * sesión 1 (ya pasada): confirmada, o 'injured' si el jugador está lesionado;
--   * sesión 2 (la próxima): algo de variedad;
--   * el resto: pendientes.
INSERT INTO attendances (session_id, player_id, status, reason)
    SELECT s.session_id,
           p.player_id,
           CASE
               WHEN s.session_id = 1 AND p.injured = 1                                 THEN 'injured'
               WHEN s.session_id = 1                                                   THEN 'confirmed'
               WHEN s.session_id = 2 AND p.player_name IN ('Capi', 'Gabo', 'Sergio', 'Nico') THEN 'confirmed'
               WHEN s.session_id = 2 AND p.player_name = 'Leo'                         THEN 'absent'
               WHEN s.session_id = 2 AND p.player_name = 'Hugo'                        THEN 'injured'
               ELSE 'pending'
           END,
           CASE WHEN s.session_id = 2 AND p.player_name = 'Leo' THEN 'Exam on Friday morning' END
    FROM training_sessions s
    CROSS JOIN players p
    ORDER BY s.session_id, p.player_id;

-- ---------- news (autores = usuarios con rol player: 2 = Capi, 3 = Gabo) ----------
-- strftime(formato, 'now', '-14 days') -> la fecha de hace 14 días en formato ISO UTC.
INSERT INTO news (news_id, title, information, author_id, created_at) VALUES
    (1, 'Capi injury update', 'Our captain Capi suffered a minor muscle strain in the last match. Medical staff report he should be back to full training by next week.', 2, strftime('%Y-%m-%dT12:00:00Z', 'now', '-14 days')),
    (2, 'Outstanding performance vs Universidad Francisco Victoria', 'Antony delivered a goalkeeping masterclass with 8 crucial saves in our recent draw. Despite the result, the squad showed impressive defensive coordination.', 3, strftime('%Y-%m-%dT12:00:00Z', 'now', '-12 days')),
    (3, 'Team party after the victory', 'The squad celebrated the 3-1 victory against ESIC with a memorable team gathering in Madrid. Photos show the players in high spirits.', 2, strftime('%Y-%m-%dT12:00:00Z', 'now', '-10 days')),
    (4, 'Gabo’s surprise DJ set at university event', 'Fullback Gabo surprised everyone by spinning tracks at the CUNEF University cultural event last weekend. The crowd loved his mix!', 2, strftime('%Y-%m-%dT12:00:00Z', 'now', '-7 days')),
    (5, 'Capi graduates with honours', 'Team captain Capi completed his Business degree with distinction. His professors praised his dedication to both academics and athletics.', 3, strftime('%Y-%m-%dT12:00:00Z', 'now', '-5 days')),
    (6, 'Training this week: open session', 'Wednesday’s tactical session is open to everyone. Come and support the team at Campos de Fútbol Ganapanes!', 3, strftime('%Y-%m-%dT12:00:00Z', 'now', '-1 days'));
