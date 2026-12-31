const express = require('express');
const { register, getUsers, getUser, updateUser, deleteUser, login, updatePrivileges } = require('../controllers/user.controller');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { requirePrivilege } = require('../middlewares/privilege.middleware');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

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
    }
});
const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 * 1024 }
});

userRouter = express.Router();

userRouter.post('/register', authMiddleware, requirePrivilege('team', 'create'), upload.single('image'), register);
userRouter.post('/user-login', login);
userRouter.get('/get-users', authMiddleware, getUsers);
userRouter.get('/get-user/:id', authMiddleware, getUser);
userRouter.patch('/update-user/:id', authMiddleware, requirePrivilege('team', 'edit'), upload.single('image'), updateUser);
userRouter.patch('/update-privileges/:id', authMiddleware, updatePrivileges);
userRouter.delete('/delete-user/:id', authMiddleware, requirePrivilege('team', 'delete'), deleteUser);
module.exports = userRouter;
