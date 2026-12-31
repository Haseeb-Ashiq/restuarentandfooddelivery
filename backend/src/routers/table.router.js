const express = require('express');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { requirePrivilege } = require('../middlewares/privilege.middleware');
const { addTable, getTables, getTable, updateTable, deleteTable } = require('../controllers/table.controller');

tableRouter = express.Router();

tableRouter.post('/add-table', authMiddleware, requirePrivilege('tables', 'create'), addTable);
tableRouter.get('/get-tables', getTables);
tableRouter.get('/get-table/:id', authMiddleware, getTable);
tableRouter.patch('/update-table/:id', authMiddleware, requirePrivilege('tables', 'edit'), updateTable);
tableRouter.delete('/delete-table/:id', authMiddleware, requirePrivilege('tables', 'delete'), deleteTable);

module.exports = tableRouter;