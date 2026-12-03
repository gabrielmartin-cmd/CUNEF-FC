// optionsController.js — [P2 · Parte C] GET /api/options: las listas cerradas para los <select> de React.
//
// En la Práctica 1 estas listas estaban ESCRITAS en el HTML (<option value="goalkeeper">...). El enunciado
// de la P2 pide que TODA lista venga de la API. Las sacamos de las MISMAS constantes que usan los
// validadores: si mañana se añade una posición, se cambia en playerValidator.js y el <select> la muestra
// sola. Así el formulario nunca puede ofrecer un valor que luego el servidor rechace con 400.
//
// Respuesta: { positions: [{ value, label }], trainingTypes: [...], ... }
//   value = lo que se envía a la API · label = lo que ve el usuario
const { POSITIONS } = require('../validators/playerValidator');
const { TYPES } = require('../validators/trainingSessionValidator');
const { STATUSES: ATTENDANCE_STATUSES } = require('../validators/attendanceValidator');
const { SORTS: PLAYER_SORTS } = require('./playersController');
const { STATUSES: MATCH_STATUSES, CALLUP_ROLES } = require('./matchesController');

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// 'shirtNumber' -> 'Shirt number'
const humanize = (s) => capitalize(s.replace(/([A-Z])/g, ' $1').toLowerCase());
const toOptions = (values) => values.map((value) => ({ value, label: humanize(value) }));

// Orden de la plantilla: el nombre y el dorsal de menor a mayor; las estadísticas de mayor a menor ("-").
const ASCENDING_SORTS = ['name', 'shirtNumber'];

// GET /api/options  (público: son datos de configuración, no hay nada privado)
function getOptions(req, res) {
    res.json({
        positions: toOptions(POSITIONS),
        trainingTypes: toOptions(TYPES),
        attendanceStatuses: toOptions(ATTENDANCE_STATUSES),
        matchStatuses: toOptions(MATCH_STATUSES),
        callupRoles: toOptions(CALLUP_ROLES),
        // El filtro ?injured= es un booleano, pero en pantalla se ve como dos opciones con nombre.
        injuredStates: [{ value: 'false', label: 'Available' }, { value: 'true', label: 'Injured' }],
        playerSorts: Object.keys(PLAYER_SORTS).map((key) => ({
            value: ASCENDING_SORTS.includes(key) ? key : `-${key}`,
            label: humanize(key)
        }))
    });
}

module.exports = { getOptions };
