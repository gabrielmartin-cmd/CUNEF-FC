-- =====================================================================================
-- 002_add_users.sql — [P2] Segunda migración: usuarios (Parte B) y quién escribió qué.
-- =====================================================================================
-- El enunciado pide la tabla users en SU PROPIA migración. Esto muestra para qué sirven las
-- migraciones: la BD de 001 ya existe (y podría tener datos) y aquí la CAMBIAMOS sin borrarla:
--   1. creamos users;
--   2. añadimos a news y training_sessions la columna que apunta al usuario autor/creador.
-- =====================================================================================

-- ---------- users ----------
-- Cuentas para el login. Aquí viven los ROLES:
--   fan    -> solo lee (es lo que crea el formulario de registro: el cliente NUNCA elige su rol)
--   player -> enlazado a su ficha de jugador; publica noticias y confirma SUS asistencias
--   admin  -> puede crear, editar y borrar todo
CREATE TABLE users (
    user_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
    -- COLLATE NOCASE: 'Ana@cunef.edu' y 'ana@cunef.edu' cuentan como el MISMO email (UNIQUE y WHERE).
    email          TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(email) <= 254),
    -- Nunca la contraseña: solo su hash bcrypt (60 caracteres, empieza por $2a$/$2b$). No se puede "deshacer".
    password_hash  TEXT NOT NULL,
    role           TEXT NOT NULL DEFAULT 'fan' CHECK (role IN ('fan', 'player', 'admin')),
    -- Un usuario se enlaza como mucho a UNA ficha de jugador, y una ficha a UN usuario (UNIQUE).
    -- RESTRICT: no se puede borrar la ficha de un jugador que tiene cuenta (la API responderá 409).
    -- (SET NULL no serviría: dejaría un 'player' sin ficha y rompería el CHECK de abajo.)
    player_id      INTEGER UNIQUE REFERENCES players(player_id) ON DELETE RESTRICT,
    CHECK (role <> 'player' OR player_id IS NOT NULL)          -- rol player => tiene ficha de jugador
);

-- ---------- Autor de cada noticia ----------
-- ALTER TABLE ... ADD COLUMN añade una columna a una tabla que ya existe.
-- Límite de SQLite: una columna añadida así con REFERENCES tiene que admitir NULL (las filas que ya
-- había no tendrían autor). Por eso no lleva NOT NULL. Que una noticia NUEVA siempre tenga autor lo
-- garantiza el controlador, que lo saca del token del usuario (nunca del body).
-- SET NULL: si algún día se borra una cuenta, sus noticias se conservan con autor desconocido.
ALTER TABLE news ADD COLUMN author_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL;

-- ---------- Quién creó cada sesión de entrenamiento ----------
-- Mismo razonamiento: la sesión sigue siendo útil para el equipo aunque se borre la cuenta del admin.
ALTER TABLE training_sessions ADD COLUMN created_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL;

CREATE INDEX idx_news_author ON news(author_id);
