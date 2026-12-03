# Registro de uso de IA — Práctica 2 (borrador para AI/ai-report-p2.docx)

Este archivo apunta, sesión a sesión, qué le pedimos a la IA, qué devolvió, qué encontramos mal y qué
cambiamos. Al final se convierte en el informe `ai-report-p2.docx` (Parte D).
Para cada afirmación hay que añadir evidencia (captura recortada o enlace a la conversación).

---

## Sesión 1 — Planificación de la práctica (Claude Code, 03/12/2026)

- **Pedimos:** que leyera el enunciado (PDF) y nuestro repo, y nos explicara qué falta en cada parte antes de tocar código.
- **Devolvió:** plan por pasos (0 → A → B → C → D) y un análisis de nuestro código:
  - Parte A: `futuro-bd/` no se puede activar sin más (usa `node:sqlite` en vez de `better-sqlite3`, no hay migraciones
    numeradas, `users` no va en su propia migración, columnas que no cuadran con los validadores…).
  - Parte B: casi hecha; falta sacar el secreto JWT del código, mover el registro a `/api/auth/signup` y añadir `/me`.
  - Parte C: 6 páginas → componentes React, `api.js`, `AuthContext`, `<select>` desde la API (`GET /api/options`).
- **Evidencia:** _(captura de la respuesta del plan)_

## Sesión 1 (cont.) — Paso 0: preparación

- Rama `practica-2` en el repo de la Práctica 1 (el enunciado pide no empezar un proyecto nuevo).
- `.gitignore` con `.env`, `*.db`, `*.db-journal` ANTES de crear esos archivos (comprobado con `git check-ignore`).
- `.env.example` (valores falsos, se sube) y `.env` (JWT_SECRET aleatorio de 96 caracteres generado con `crypto`, no se sube).
- `npm install better-sqlite3`; scripts `start`/`dev` con `--env-file=.env`, `db:migrate` y `db:reset`.
- Decisiones aceptadas por defecto: `GET /api/options` para las listas de los `<select>`; mantener
  `UNIQUE(team_id, shirt_number)` y convertir el choque en un 409.
- Verificación: `npm test` → 28/28 OK (nada roto todavía).

---

## Parte A — Persistencia

### Iteración 0 — el prompt original (Práctica 1, citado completo)

> Debes actuar como un experto en creacion de applicaciones web inteligentes. Para poder ayudarnos a enlazar el index
> con el backend de nuestra base de datos. Piensa que somos estudiantes de 2º de IA y Ciencia de Datos y estamos
> aprendiendo a desarrollar applicaciones webs inteligentes en las que se les va a implementar obviamente una base de
> datos. Recuerda que se trata de una app que va a ser usada por un equipo de futbol en el que queremos tambien
> implementar lo comentado en la conversación anterior en la que hablamos de tener sección de jugadores con sus
> estadísticas, de partidos anteriores, partidos por venir, noticias sobre el equipo y recientemente añadimos una
> sección sobre las sesiones de entrenamiento y las convocatorias a partidos. Queremos que nos ayudes pues a poder
> relacionar el index de la app con el backend y que respeter las relaciones que hemos creado y que estan
> especificadas en el word que te voy a mandar.

**Qué devolvió:** el esquema y la conexión que guardamos en `futuro-bd/` (`schema.sql`, `db.js` con `node:sqlite`, `seed.js`).

**Revisión del prompt con los 5 criterios del enunciado:**

| Criterio del PDF | ¿Lo tenía? | Comentario |
|---|---|---|
| Contexto y rol | A medias | Hay rol ("experto") y público (estudiantes), pero no la tecnología: ni Express, ni SQLite, ni `better-sqlite3`, ni la estructura de carpetas. |
| Pegar el input real | No | Describe las secciones ("jugadores con sus estadísticas…") en vez de pegar los campos, tipos y reglas. Remite a un Word y a "la conversación anterior". |
| Restricciones | No | No pide FK con `ON DELETE` razonado, ni `CHECK` iguales a los validadores, ni placeholders `?`, ni `null` si no se encuentra. |
| Qué NO hacer | No | No prohíbe inventar tablas/columnas, ni MongoDB, ni secretos en el código. |
| Formato de salida | No | No dice qué archivos ni con qué nombres. |

**Qué encontramos mal en la respuesta (y cómo):** leyendo `schema.sql` frente a nuestros validadores y al enunciado:
1. Usa `node:sqlite`; el enunciado exige `better-sqlite3`.
2. Un único `schema.sql` con `CREATE TABLE IF NOT EXISTS` que se ejecuta en cada arranque, en vez de migraciones numeradas.
3. `users` está en el mismo archivo; el enunciado lo quiere en su propia migración.
4. Columna inventada `players.status ('available','injured')`, pero nuestra API usa `injured` (true/false).
5. Columnas que los validadores exigen pero en la BD pueden ser `NULL` (`shirt_number`, `height`, `weight`, `dob`,
   `teams.stadium`, `teams.creation_date`, `matches.location`) y faltan los `CHECK` de rangos (1–99, 140–220, 0–500…).
6. FK sin `ON DELETE` razonado (`attendances.player_id`, `callups.player_id`, `players.team_id`, `matches → teams`).
7. `UNIQUE(team_id, shirt_number)` que ningún validador comprueba (daría un 500 en vez de un 409).
8. Datos de ejemplo en un script JS (`seed.js`) en vez de `seed.sql`.

**Qué hacemos después:** reescribir el prompt siguiendo los 5 criterios (iteración 1, abajo).

### Iteración 1 — prompt rediseñado (Claude Code, sesión 1)

**Prompt:** el prompt rediseñado con los 5 bloques [ROL Y CONTEXTO] [INPUT REAL] [RESTRICCIONES] [QUÉ NO HACER]
[FORMATO DE SALIDA] (texto completo en la conversación de la sesión 1 → copiarlo aquí en el informe).
Pegamos como input real las tablas de recursos del README, las reglas de borrado y el contrato de `/stats`.

**Qué devolvió (Paso A1, la parte SQL):** `migrations/001_init.sql`, `migrations/002_add_users.sql`, `seed.sql`.
El resto (`connection.js`, `migrate.js`, modelos) se hace en A2/A3.

**Problemas de diseño que aparecieron al generarlo (y la decisión tomada):**
1. Las reglas que dependen de "hoy" (`dob` en el pasado, `creationDate` no futura) no pueden ir en un `CHECK`:
   SQLite prohíbe `date('now')` en un CHECK. → Se quedan solo en los validadores; en la BD van los rangos fijos.
2. El prompt pedía `users` en su propia migración, pero `news.author_id` y `training_sessions.created_by` apuntan a
   `users`. → La 002 las añade con `ALTER TABLE ... ADD COLUMN`. SQLite exige que esa columna admita NULL, así que
   no puede ser `NOT NULL`; elegimos `ON DELETE SET NULL` (la noticia sobrevive si se borra la cuenta) y el
   controlador garantiza el autor a partir del token.
3. `users.player_id`: `SET NULL` rompería el CHECK "rol player ⇒ tiene ficha". → `RESTRICT` (la API dará 409).
4. Quitamos `teams.name UNIQUE` de futuro-bd (ningún validador lo comprueba → sería una regla inventada que daría 500).
   Mantenemos `UNIQUE(team_id, shirt_number)` por decisión del equipo (se traducirá a 409 en A3).
5. `seed.js` usaba fechas relativas a hoy con JavaScript. → En SQL: `date('now','localtime','+5 days') || 'T16:00'`.
   Las 90 asistencias (bucles `for`) → `INSERT ... SELECT ... CROSS JOIN` con `CASE`.

**Cómo lo verificamos:** script que crea la BD en memoria, aplica 001 → 002 → seed y prueba la checklist del lab:
- filas por tabla (7 equipos, 18 jugadores, 4 usuarios, 17 partidos, 16 convocados, 5 sesiones, 90 asistencias, 6 noticias);
- `PRAGMA foreign_key_check` vacío;
- 14 inserciones inválidas rechazadas (CHECK, UNIQUE, FK) y 6 pruebas de `ON DELETE` (RESTRICT, CASCADE, SET NULL)
  y de AUTOINCREMENT → **20/20 OK**.
- Hallazgo para A3: un borrado bloqueado por `RESTRICT` llega como `SQLITE_CONSTRAINT_TRIGGER`, no como
  `SQLITE_CONSTRAINT_FOREIGNKEY`: hay que tenerlo en cuenta al traducir errores de la BD a 409.
- **Evidencia:** _(captura de la salida del script de verificación)_

### Paso A2 — conexión y migraciones (Claude Code, sesión 1)

**Qué se hizo:** `src/db/connection.js` (abre la BD una vez, `PRAGMA foreign_keys = ON`), `src/db/migrate.js`
(tabla `schema_migrations`, aplica solo las pendientes, cada una en una transacción; `--reset` borra el archivo,
migra y carga `seed.sql`), y `DATABASE_FILE` en `src/config.js` (resuelto desde la raíz del proyecto).

**Decisiones:**
- `models/index.js` se aplaza al A3: depende de los modelos, que aún no existen.
- Ruta de la BD relativa a la raíz del proyecto (no a la carpeta desde la que se lanza node).
- Sin WAL (OneDrive se lleva mal con los archivos `-wal`/`-shm`).
- `migrate()` y `seed()` se exportan para que los tests monten una BD `:memory:`.

**Cómo lo verificamos:** (1) `db:reset` → aplica 001 y 002 y carga el seed; (2) `db:migrate` otra vez → "No hay
migraciones pendientes"; (3) una `003` de prueba → solo se aplica la 003; (4) una `004` rota (2ª sentencia falla) →
error y la tabla de su 1ª sentencia NO existe (ROLLBACK correcto); `foreign_keys` = 1; `npm test` sigue en 28/28.
- **Evidencia:** _(captura de la salida de `npm run db:reset` y del visor SQLite con las tablas)_

### Paso A3 — modelos en SQL (Claude Code, sesión 1)

**Qué se hizo:**
- `src/models/index.js` (sustituye a `store.js`) entrega la conexión a cada modelo; cada `*Model.js` es una
  función `(db) => { métodos }` con los MISMOS nombres que en la P1 (`list`, `findById`, `create`, `replace`, `remove`…).
- 8 modelos en SQL con `?` en todos los valores. Los filtros se construyen como lista de trozos `WHERE` escritos por
  nosotros + array de parámetros. `ORDER BY` no admite `?`: es seguro porque la columna sale de la lista blanca de `parseSort`.
- `/api/players/stats` en SQL (`COUNT`, `SUM`, `AVG`, `GROUP BY position`, edad calculada con `strftime`),
  misma respuesta JSON que en la P1. Clasificación con una CTE (`WITH results AS ... UNION ALL ... GROUP BY`).
- Transacciones: crear una sesión + sus 18 asistencias, y sustituir una convocatoria.
- Cascadas: los `removeWhere` de JavaScript desaparecen, los hace la BD con `ON DELETE CASCADE`.
- Controladores: solo `store` → `models`, `injured === 1` (SQLite guarda 1/0) y 409 por dorsal repetido.
- `app.js`: `SQLITE_CONSTRAINT_UNIQUE` / `FOREIGNKEY` / `TRIGGER` → 409 (el `TRIGGER` lo descubrimos en A1).
- `server.js` avisa "ejecuta npm run db:reset" si la BD está vacía; `npm test` usa una BD `:memory:`.
- Borrados `src/data/` y `futuro-bd/` (siguen en el historial de git).

**Errores encontrados al verificar (para la sección 4 del informe):**
1. **Regresión en la búsqueda con tildes** (introducida al pasar a SQL, la cazamos nosotros): en la P1, `toLowerCase()`
   de JavaScript hacía que "álex" encontrara a "Álex". El `LIKE` de SQLite solo ignora mayúsculas en letras ASCII,
   así que con SQL "álex" devolvía `[]`. Los 36 tests pasaban porque ninguno buscaba con tildes. Lo detectamos
   probando búsquedas a mano. Solución: registrar con `db.function()` una función `unicode_lower()` (JavaScript
   dentro del SQL) y añadir un test con "ÁLEX".
2. El script de limpieza de `utils.js` falló a medias por los saltos de línea de Windows (CRLF): el servidor no
   arrancaba (`nextId is not defined`). Lo vimos al arrancar con `npm start` y se corrigió a mano.

**Cómo lo verificamos:** `npm test` → 28/28 con los tests antiguos SIN cambiarlos (prueba de que el contrato de la API
no cambió) + 9 tests nuevos de BD (comodines de LIKE, intento de inyección SQL, tildes, dorsal 409, RESTRICT 409,
CASCADE, transacción de la sesión, clasificación) → **37/37**. Arranque real con `npm start` y petición a `/stats`.
- **Evidencia:** _(captura de `npm test` con 37 passed y de Postman con /api/players/stats)_

---

## Parte B — Autenticación (Claude Code, sesión 1)

**Punto de partida:** ya teníamos JWT + bcryptjs + roles (fan / player / admin) desde los labs de la P1. Le pedimos a la IA
que revisara lo que había frente al enunciado en vez de rehacerlo.

**Opciones exploradas con la IA y qué elegimos:**

| Pregunta | Opciones que planteó la IA | Qué elegimos y por qué |
|---|---|---|
| ¿JWT o sesión? | Sesión con cookie (el servidor guarda la sesión; hay que protegerse de CSRF) vs JWT firmado (el servidor no guarda nada) | **JWT**: ya lo teníamos, funciona igual en React, Postman y los tests (una cabecera) y no necesita otra tabla |
| ¿Dónde guardar el token? | `localStorage` (simple, legible por JS → riesgo XSS) vs cookie `httpOnly` (JS no la lee, pero vuelve el problema de CSRF y es más complejo con el proxy de Vite) | **localStorage** + no pintar nunca HTML del usuario (React escapa el texto) + caducidad de 8 h |
| Hash de contraseñas | `bcrypt` (nativo, hay que compilar) vs `bcryptjs` (mismo algoritmo en JS puro) vs `crypto.scrypt` de Node | **bcryptjs**, 10 rondas: es el bcrypt que pide el enunciado y no da problemas de compilación en Windows |
| 401 vs 403 | 401 = no autenticado (sin token, token falso o caducado); 403 = autenticado pero sin permiso | Ya lo cumplíamos. Añadimos tests de los dos casos |

**Qué encontró la revisión (lo que NO cumplía):**
1. **Secreto en el código:** `config.js` tenía `JWT_SECRET: process.env.JWT_SECRET || 'dev-only-secret-change-me'`. Como el
   repo es público, cualquiera podía firmar un token `{ role: 'admin' }` válido. → Sin valor por defecto: el servidor no
   arranca si falta, es `change-me` o tiene < 32 caracteres. **Test:** un token firmado con el secreto antiguo → 401.
2. El registro estaba en `POST /api/users` y el enunciado lo pide en `routes/auth.js`. → `POST /api/auth/signup`, que
   además devuelve ya el token (antes la web hacía dos peticiones: registro + login).
3. Faltaba un "¿quién soy?" para que React recupere la sesión al recargar. → `GET /api/auth/me` (lee la BD, así una
   cuenta borrada deja de valer aunque su token no haya caducado).
4. README sin justificar el enfoque → sección "Autenticación" en Design decisions.
5. Postman solo tenía login → peticiones 12–15: signup (guarda `fanToken`), `/auth/me` (200), crear jugador sin token (401)
   y como fan (403).

**Problemas durante la implementación:**
- Al simular Postman salió 404 en `/auth/me`: había un servidor ANTIGUO (el de la P1, arrancado antes de empezar) ocupando
  el puerto 3000, y el nuevo no pudo arrancar. Lo vimos mirando qué proceso escuchaba en el puerto. → Prueba en el puerto 3999.
- El script que añadía las peticiones reformateaba toda la colección (diff de 90 líneas que no habíamos tocado).
  → Se deshizo y se insertaron las peticiones como texto: el diff queda en 2 líneas cambiadas + las añadidas.

**Verificación:** `npm test` → **45/45** (8 tests nuevos de auth: contraseña mal = mismo mensaje que email desconocido,
signup siempre fan aunque pida admin, email repetido con otras mayúsculas → 409, 400 con todos los campos, login con la
cuenta nueva, `/me` 200/401, token falsificado → 401, fan → 403, `/api/users` → 404). Arranque con secreto inseguro
→ error claro. En la BD solo hay hashes `$2a$10$…`.
- **Evidencia:** _(captura del Runner de Postman con las peticiones 12–15 en verde y del error al arrancar sin JWT_SECRET)_

---

## Parte C — React

### Paso C1 — base de la app (Claude Code, sesión 1)

**Qué se hizo:**
- `npm create vite@latest client -- --template react` (el comando del enunciado) + `react-router-dom` para las páginas.
  Se borraron los archivos de ejemplo de la plantilla; `Styles.css` y el logo se copiaron de `public/` sin cambios
  (solo se añadieron al final 3 reglas `[P2]` para el estado de sesión en la cabecera).
- `vite.config.js` con el proxy `/api` → `http://localhost:3000` (el del enunciado).
- `src/api.js`: el ÚNICO `fetch`. Versión React de `public/js/api.js`: token en `localStorage`, `response.ok`, `ApiError` con
  los errores por campo; si llega un 401 con token, lanza un evento para cerrar la sesión en toda la app.
- `context/AuthContext.jsx` (`useContext`): `user`, `login()`, `signup()`, `logout()`, `hasRole()`. Al abrir la página
  recupera la sesión con `GET /api/auth/me` (endpoint creado en la Parte B precisamente para esto).
- Componentes: `Layout` (cabecera + `<Outlet />` + pie), `Header` (con `NavLink`, que pone `aria-current="page"`, el mismo
  atributo que ya usaba el CSS), `Footer`, `PageHero` (props), `Status` (carga / error / vacío). Páginas en esqueleto.
- **Hook nuevo (para la Parte D): `useFetch`**, un hook propio que sustituye a `loadList()` de `ui.js`: `{ data, loading, error, reload }`,
  se recarga al cambiar la URL e ignora respuestas desordenadas.
- Backend: `GET /api/options` con las listas cerradas (posiciones, tipos de entrenamiento, estados…) sacadas de las
  MISMAS constantes de los validadores. Así se cumple "every `<select>` from the API" y el formulario no puede ofrecer
  un valor que el servidor rechace. Test: cada opción de ordenación se prueba contra `/api/players` (47/47).

**Lo que señaló el linter (oxlint) y cómo se corrigió:**
1. `set-state-in-effect` en `useFetch`: la primera versión hacía `setLoading(true)` al empezar el efecto, lo que provoca
   un render extra. → `loading` ya no se guarda en el estado: se deduce comparando la petición actual con la del último
   resultado. Efecto secundario bueno: mientras carga, la lista anterior sigue visible (no "parpadea" al escribir en el buscador).
2. `only-export-components` en `AuthContext.jsx`: Fast Refresh no funciona si un `.jsx` exporta algo que no es un componente.
   → `createContext` pasa a `authContextObject.js`.

**Verificación:** `lint` sin avisos, `build` correcto. Prueba de integración: Vite → proxy → Express → SQLite
(página servida, `/squad` resuelto por React Router, `/api/options` y login + `/api/auth/me` a través del proxy).
Como el puerto 3000 seguía ocupado por el servidor antiguo de la P1, la prueba se hizo con Express en 3999 y una
configuración temporal de Vite.
- **Evidencia:** _(captura de http://localhost:5173 con la cabecera "Signed in as …" tras el login, en el paso C2)_

### Paso C2 — todas las páginas (Claude Code, sesión 1)

**Qué se hizo:** las 6 páginas de `public/` pasan a React con el MISMO HTML/CSS (mismas clases), pero el DOM ya no se
toca a mano: cada página describe lo que se ve a partir del estado y de lo que devuelve la API. Un commit por página.

| Página | Lo que hace | Piezas de React que usa |
|---|---|---|
| Login / Signup | Formularios controlados, errores junto a cada campo, aviso si ya hay sesión, vuelve a la página de origen | `useState`, `useAuth` (contexto), `useNavigate`, `useLocation` |
| Home | Próximo partido, datos del club y "Squad at a glance" | 3 `useFetch` independientes |
| News | Lista + publicar/editar (mismo formulario) + borrar; formulario solo player/admin; Edit/Delete solo autor o admin | `useFetch().reload`, ajuste de estado al cambiar una prop |
| Squad | Buscador (debounce 300 ms), filtros y orden **en el servidor**; estadísticas; CRUD de jugadores en un diálogo | **`useReducer`** (formulario de 11 campos), `useDebouncedValue`, `useOptions` |
| Training | Calendario mensual, filtro de tipo, detalle por rol, asistencia del player y del admin, CRUD de sesiones | componentes con estado propio por fila, `useRef` (scroll en móvil) |
| Season | Partidos + convocatoria, resultados, clasificación, equipos; CRUD de partidos/equipos; editor de convocatoria | patrón "carga → editor" (sin `useEffect` para copiar datos al estado) |

Piezas comunes nuevas:
- `hooks/useSubmit.js` (hook propio): valida con los atributos HTML (`required`, `min`, `max`…), envía, desactiva el botón
  y reparte los errores 400 `{ field, message }` **debajo de su campo** (lo pide el enunciado); 401/403/409 van al aviso general.
- `components/Field.jsx`: etiqueta + control + pista + error, con `aria-invalid` y `aria-describedby`.
- `components/Dialog.jsx`: el `<dialog>` nativo abierto con `showModal()` desde `useRef` + `useEffect`.
- `hooks/useDebouncedValue.js` y `hooks/useOptions.js` (todas las listas de los `<select>` salen de `GET /api/options`
  o de `GET /api/teams`; ninguna está escrita a mano en el cliente).

**Hooks nuevos para la Parte D:** `useReducer` (por qué compensa frente a 11 `useState`: todas las reglas de cambio del
formulario en una función pura), `useRef` (acceso al elemento real del DOM para `showModal()` y `scrollIntoView()`),
y los hooks propios `useSubmit` y `useDebouncedValue` (este último usa el *cleanup* de `useEffect` para cancelar el temporizador).

**Problemas encontrados y cómo se resolvieron:**
1. *Mensajes de validación en español*: `validationMessage` del navegador sale en el idioma del sistema y la web está en
   inglés. → Los mensajes se construyen a partir de `validity` (`valueMissing`, `rangeOverflow`…) y la etiqueta del campo.
2. *Fecha de nacimiento con dos mensajes*: con `max={hoy}` en el input, el navegador y la regla propia daban dos errores
   juntos. → Se quitó el `max` y se dejó solo la regla "must be in the past".
3. *Mensaje "News updated." que desaparecía*: al guardar, `editing` pasa a `null` y el formulario se limpiaba entero,
   aviso verde incluido. → Solo se limpia el aviso al **empezar** a editar.
4. *Convocatoria desactualizada en la tarjeta*: tras guardarla, la tarjeta seguía mostrando la anterior (su `useFetch` no
   sabía que había cambiado). → Contador `version` en la clave (`key`) de las tarjetas: al cambiar, React las crea de nuevo.
5. *`StrictMode` y `<dialog>`*: en desarrollo React monta, desmonta y vuelve a montar; `showModal()` sobre un diálogo ya
   abierto lanza un error. → Se comprueba `dialog.open` antes de abrir y de cerrar, y Esc se gestiona con `onCancel`.
6. *Un commit que no se creó*: redirigir la salida de `git commit` en PowerShell lo interrumpió (los avisos CRLF se
   tratan como error). → Mensaje en un fichero temporal y `git commit -F`; comprobado con `git log`.

**Verificación:** `lint` sin avisos y `build` correcto tras cada página. Prueba real en navegador (Edge sin ventana,
`--dump-dom`) con Express en 3999 y Vite en 5199: las 6 páginas se pintan con datos de SQLite; con sesión de **admin**
aparecen New match / Manage call-up / New team / New player / Edit / Delete; con **player** (Capi) se ven las sesiones
privadas y su asistencia; con **fan** no aparece ni el formulario de noticias ni Edit/Delete.
- **Evidencia:** _(capturas: error de validación junto a un campo, error 400 del servidor junto a su campo, filtros de Squad,
  Training como player, diálogo de convocatoria como admin)_
### Paso C3 — quitar la web antigua (Claude Code, sesión 1)

**Qué se hizo:**
- `src/app.js`: fuera `express.static(public/)` y el CORS de desarrollo (servía para abrir los `.html` con doble clic o
  Live Server). Express queda como **solo API**: `/` o `/squad.html` responden 404 en JSON. No hace falta CORS porque
  el proxy de Vite hace que el navegador vea un único origen.
- Borrada la carpeta `public/` (6 `.html`, 8 scripts, CSS y logo, que ya estaban copiados en `client/`).
  `CSS_PROPERTIES_GUIDE.md` (guía de estudio del CSS, no forma parte de la web) se **movió** a `client/` en vez de borrarse.
- Comentarios del backend que nombraban `squad.html`, `training.html` o `public/js/api.js` → apuntan a React y `/api/options`.
- README: título "Practice 2", sección *Front end* reescrita (estructura de `client/src`, tabla ruta → página → endpoints,
  cómo se cumplen los requisitos de la Parte C) y la decisión de diseño sobre `express.static` actualizada.

**Problema encontrado:** al borrar `public/` con `git rm -r` iba a desaparecer también la guía de CSS, que es documentación
vuestra y no código de la web. → Se recuperó y se movió con `git mv` (el historial la conserva como renombrado).

**Verificación:** `npm test` → **48/48** (el test "static front end is served" se sustituyó por dos: `/` → 404 JSON y
ninguna cabecera `Access-Control-Allow-Origin`). Servidor arrancado: `/api/teams/1` → 200, `/` y `/squad.html` → 404 JSON.
- **Evidencia:** _(captura de `npm test` con 48 passed y de http://localhost:5173 funcionando con la carpeta public/ ya borrada)_
---

## Parte D — informe (Claude Code, sesión 1)

- Generado `AI/ai-report-p2.docx` a partir de este registro, los commits y salidas re-ejecutadas sobre el código final.
  Plantilla: una COPIA de `AI/AI report .docx` (mismos estilos, portada y cabecera); el original no se modifica.
- Cuerpo de 5 páginas (+ portada y contraportada, como en la P1), en inglés como el enunciado; los prompts, en español
  y completos (iteración 0 y la final).
- Evidencias: enlaces a commits de la rama (renombrada a `practice-2` al subirla a GitHub) y 4 figuras con salida REAL:
  verificación del A1 (20/20), el fallo de las tildes reproducido sobre el seed, `npm test` (48/48) y una captura de
  Squad como admin (Edge sin ventana).
- **Problema encontrado:** en la primera versión de la Fig. 1 se tradujeron al inglés líneas que en la salida real están
  en español. Se rehízo con el texto literal (solo se eligen líneas y se juntan espacios de relleno).
- **Revisión del equipo:** tras leer el borrador pedimos dos cambios: decir en la Introducción que todo lo hicimos los
  dos juntos, y citar en la tabla 3.4 los prompts importantes que mandamos. También pedimos subirlo a GitHub
  (rama `practice-2`).