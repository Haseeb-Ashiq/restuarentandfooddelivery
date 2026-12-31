const express = require('express');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { requirePrivilege } = require('../middlewares/privilege.middleware');
const { getSettings, updateSettings } = require('../controllers/settings.controller');

const settingsRouter = express.Router();
settingsRouter.get('/get-settings', getSettings);
settingsRouter.patch('/update-settings', authMiddleware, requirePrivilege('settings', 'edit'), updateSettings);

module.exports = settingsRouter;
