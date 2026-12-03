const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pool = require('../db');
const auth = require('../middleware/auth');
const router = express.Router();
router.use(auth);

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname);
        cb(null, `${unique}${ext}`);
    }
});
const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
    fileFilter: (req, file, cb) => {
        if (/^image\//.test(file.mimetype)) cb(null, true);
        else cb(new Error('Только изображения'));
    }
});

// Получить фото комнаты
router.get('/room/:roomId', async (req, res) => {
    const [rows] = await pool.query(
        `SELECT p.* FROM photos p
         JOIN rooms r ON p.room_id = r.id
         JOIN objects o ON r.object_id = o.id
         WHERE o.user_id = ? AND r.id = ?`,
        [req.userId, req.params.roomId]
    );
    res.json(rows);
});

// Загрузить
router.post('/', upload.single('file'), async (req, res) => {
    try {
        const { task_id, room_id, comment } = req.body;
        if (!req.file) return res.status(400).json({ error: 'Файл не получен' });
        if (!task_id && !room_id) return res.status(400).json({ error: 'Укажите task_id или room_id' });

        // Проверка владельца через room/task
        const [own] = await pool.query(
            `SELECT r.id FROM rooms r JOIN objects o ON r.object_id = o.id
             WHERE r.id = ? AND o.user_id = ?`,
            [room_id, req.userId]
        );
        if (!own.length) {
            fs.unlinkSync(req.file.path);
            return res.status(403).json({ error: 'Нет доступа' });
        }

        const filePath = `/uploads/${req.file.filename}`;
        const [r] = await pool.query(
            'INSERT INTO photos (task_id, room_id, file_path, comment) VALUES (?, ?, ?, ?)',
            [task_id || null, room_id || null, filePath, comment || null]
        );
        res.status(201).json({ id: r.insertId, file_path: filePath, comment });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

// Удалить
router.delete('/:id', async (req, res) => {
    const [rows] = await pool.query(
        `SELECT p.* FROM photos p
         JOIN rooms r ON p.room_id = r.id
         JOIN objects o ON r.object_id = o.id
         WHERE p.id = ? AND o.user_id = ?`,
        [req.params.id, req.userId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Не найдено' });

    const photo = rows[0];
    const abs = path.join(__dirname, '..', photo.file_path.replace(/^\//, ''));
    if (fs.existsSync(abs)) fs.unlinkSync(abs);

    await pool.query('DELETE FROM photos WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
});

module.exports = router;