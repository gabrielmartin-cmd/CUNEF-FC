// models/usersModel.js — [P2] usuarios para el login y el registro, en SQL. Sustituye a src/data/models/users.js.

module.exports = function createUsersModel(db) {
    const stmts = {
        // La columna email es COLLATE NOCASE (002_add_users.sql): este "=" ya no distingue mayúsculas.
        // Antes lo imitábamos con toLowerCase() en JavaScript.
        findByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
        // [P2 · Parte B] Para GET /api/auth/me. Sin password_hash: esta consulta nunca debe sacar el hash.
        findById: db.prepare('SELECT user_id, name, email, role, player_id FROM users WHERE user_id = ?'),
        // El rol va ESCRITO en el SQL ('fan'): no depende de nada que mande el cliente.
        insertFan: db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'fan')")
    };

    return {
        findByEmail: (email) => stmts.findByEmail.get(email) ?? null,
        findById: (id) => stmts.findById.get(id) ?? null,
        // Devuelve el id nuevo. passwordHash ya viene hasheado con bcrypt desde el controlador.
        createFan: ({ name, email, passwordHash }) => Number(stmts.insertFan.run(name, email, passwordHash).lastInsertRowid)
    };
};
