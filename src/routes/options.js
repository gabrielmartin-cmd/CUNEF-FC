// routes/options.js — [P2 · Parte C] montado en app.js como /api/options. Público (solo lectura).
const router = require('express').Router();
const { getOptions } = require('../controllers/optionsController');

// GET /api/options -> { positions, trainingTypes, attendanceStatuses, matchStatuses, callupRoles, injuredStates, playerSorts }
router.get('/', getOptions);

module.exports = router;
