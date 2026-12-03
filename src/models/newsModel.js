// models/newsModel.js — [P2] noticias, en SQL. Sustituye a src/data/models/news.js.

module.exports = function createNewsModel(db) {

    // LEFT JOIN con users para el nombre del autor. LEFT porque author_id puede ser NULL
    // (ON DELETE SET NULL en 002_add_users.sql): la noticia sale igual, con author_name = NULL.
    const SELECT_NEWS = `
        SELECT n.*, u.name AS author_name
        FROM news n
        LEFT JOIN users u ON u.user_id = n.author_id`;

    const stmts = {
        findById: db.prepare(`${SELECT_NEWS} WHERE n.news_id = ?`),
        // created_at no se envía: lo rellena el DEFAULT de la tabla con la hora actual.
        insert: db.prepare('INSERT INTO news (title, information, author_id) VALUES (?, ?, ?)'),
        // PUT cambia el contenido; el autor y la fecha de creación se conservan (no aparecen en el SET).
        update: db.prepare('UPDATE news SET title = ?, information = ? WHERE news_id = ?'),
        remove: db.prepare('DELETE FROM news WHERE news_id = ?')
    };

    // GET /api/news?sort=&limit=   (sort.column sale de la lista blanca del controlador)
    function list({ sort = { column: 'created_at', dir: 'DESC' }, limit = null } = {}) {
        return db.prepare(`${SELECT_NEWS} ORDER BY n.${sort.column} ${sort.dir}, n.news_id ${sort.dir} LIMIT ?`)
            .all(limit ?? -1);
    }

    return {
        list,
        findById: (id) => stmts.findById.get(id) ?? null,
        // authorId lo pasa el controlador a partir del TOKEN (req.user.userId), nunca del body.
        create: ({ title, information }, authorId) => Number(stmts.insert.run(title, information, authorId).lastInsertRowid),
        replace: (id, { title, information }) => { stmts.update.run(title, information, id); },
        remove: (id) => stmts.remove.run(id).changes > 0
    };
};
