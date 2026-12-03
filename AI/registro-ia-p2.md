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

### Iteración 1 — prompt rediseñado

_(pendiente de enviar; ver el texto en la conversación de la sesión 1)_
