const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { requirePrivilege } = require('../middlewares/privilege.middleware');
const { getDesigns, getDesign, addDesign, updateDesign, deleteDesign } = require('../controllers/design.controller');

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, `design-${Date.now()}-${file.originalname}`);
    }
});
const upload = multer({
    storage,
    limits: { fileSize: 20 * 1024 * 1024 }
});

const designRouter = express.Router();

designRouter.get('/get-designs', authMiddleware, requirePrivilege('designs', 'view'), getDesigns);
designRouter.get('/get-design/:id', authMiddleware, requirePrivilege('designs', 'view'), getDesign);
designRouter.post('/add-design', authMiddleware, requirePrivilege('designs', 'create'), upload.single('preview'), addDesign);
designRouter.patch('/update-design/:id', authMiddleware, requirePrivilege('designs', 'edit'), upload.single('preview'), updateDesign);
designRouter.delete('/delete-design/:id', authMiddleware, requirePrivilege('designs', 'delete'), deleteDesign);

module.exports = designRouter;
