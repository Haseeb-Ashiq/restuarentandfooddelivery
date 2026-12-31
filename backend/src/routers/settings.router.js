const express = require('express');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { getSettings, updateSettings } = require('../controllers/settings.controller');

const settingsRouter = express.Router();
settingsRouter.get('/get-settings', getSettings);
settingsRouter.patch('/update-settings', authMiddleware, updateSettings);

module.exports = settingsRouter;
