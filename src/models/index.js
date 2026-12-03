// =====================================================================================
// models/index.js — [P2] La ÚNICA puerta de entrada a los datos para los controladores.
// Sustituye a src/data/store.js.
// =====================================================================================
//   const models = require('../models');
//   models.players.findById(7);
//   models.players.create({ name: 'Lucas', ... });
//
// Aquí se coge la conexión (abierta una sola vez en src/db/connection.js) y se le ENTREGA a cada
// modelo. Cada archivo *Model.js exporta una función (db) => { métodos }, y la llamamos con esa conexión.
//
// Capas de la app:  routes (URL + permiso) -> controllers (validar, reglas, JSON) -> models (SQL) -> BD
// Solo los modelos ejecutan SQL. Los controladores no saben si los datos vienen de SQLite, de un array
// o de otro sitio: por eso pasar de la Práctica 1 a la 2 apenas ha tocado los controladores.
//
// Convención de todos los modelos (la misma que tenía store.js):
//   list(filtros)      -> array de filas (puede estar vacío)
//   findById(id)       -> fila o null
//   create(datos)      -> id nuevo
//   replace(id, datos) -> nada (PUT: se sustituyen todos los campos)
//   remove(id)         -> true si existía, false si no
// =====================================================================================

const db = require('../db/connection');

module.exports = {
    players: require('./playersModel')(db),
    teams: require('./teamsModel')(db),
    matches: require('./matchesModel')(db),
    news: require('./newsModel')(db),
    trainingSessions: require('./trainingSessionsModel')(db),
    attendances: require('./attendancesModel')(db),
    // No son recursos con CRUD: la clasificación se calcula con los partidos y users solo sirve para el login.
    standings: require('./standingsModel')(db),
    users: require('./usersModel')(db)
};
