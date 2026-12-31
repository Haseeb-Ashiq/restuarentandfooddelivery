const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { requireMediaRead, requirePrivilege } = require('../middlewares/privilege.middleware');
const { getMedia, uploadMedia, deleteMedia } = require('../controllers/media.controller');

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, file.filename + '-' + Date.now() + '-' + file.originalname);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 * 1024 },
});

const mediaRouter = express.Router();
mediaRouter.get('/get-media', authMiddleware, requireMediaRead, getMedia);
mediaRouter.post('/upload-media', authMiddleware, requirePrivilege('media', 'create'), upload.array('image'), uploadMedia);
mediaRouter.delete('/delete-media/:id', authMiddleware, requirePrivilege('media', 'delete'), deleteMedia);

module.exports = mediaRouter;
