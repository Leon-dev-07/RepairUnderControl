const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');
const router = express.Router();
router.use(auth);

// Все задачи комнаты
router.get('/room/:roomId', async (req, res) => {
    const [rows] = await pool.query(
        `SELECT t.* FROM tasks t
         JOIN rooms r ON t.room_id = r.id
         JOIN objects o ON r.object_id = o.id
         WHERE o.user_id = ? AND r.id = ?`,
        [req.userId, req.params.roomId]
    );
    res.json(rows);
});

// Создать
router.post('/', async (req, res) => {
    const { room_id, executor_id, name, description, due_date } = req.body;
    const [own] = await pool.query(
        `SELECT r.id FROM rooms r JOIN objects o ON r.object_id = o.id
         WHERE r.id = ? AND o.user_id = ?`,
        [room_id, req.userId]
    );
    if (!own.length) return res.status(403).json({ error: 'Нет доступа' });
    const [r] = await pool.query(
        'INSERT INTO tasks (room_id, executor_id, name, description, due_date) VALUES (?, ?, ?, ?, ?)',
        [room_id, executor_id || null, name, description || null, due_date || null]
    );
    res.status(201).json({ id: r.insertId, room_id, executor_id, name, description, due_date, is_done: 0 });
});

// Обновить
router.put('/:id', async (req, res) => {
    const { executor_id, name, description, due_date, is_done } = req.body;
    const [r] = await pool.query(
        `UPDATE tasks t
         JOIN rooms r ON t.room_id = r.id
         JOIN objects o ON r.object_id = o.id
         SET t.executor_id = ?, t.name = ?, t.description = ?, t.due_date = ?, t.is_done = ?
         WHERE t.id = ? AND o.user_id = ?`,
        [executor_id || null, name, description, due_date, is_done ? 1 : 0, req.params.id, req.userId]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Не найдено' });
    res.json({ id: Number(req.params.id), is_done: !!is_done });
});

// Переключить статус
router.patch('/:id/toggle', async (req, res) => {
    const [r] = await pool.query(
        `UPDATE tasks t
         JOIN rooms r ON t.room_id = r.id
         JOIN objects o ON r.object_id = o.id
         SET t.is_done = NOT t.is_done
         WHERE t.id = ? AND o.user_id = ?`,
        [req.params.id, req.userId]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Не найдено' });
    res.json({ ok: true });
});

// Удалить
router.delete('/:id', async (req, res) => {
    const [r] = await pool.query(
        `DELETE t FROM tasks t
         JOIN rooms r ON t.room_id = r.id
         JOIN objects o ON r.object_id = o.id
         WHERE t.id = ? AND o.user_id = ?`,
        [req.params.id, req.userId]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Не найдено' });
    res.json({ ok: true });
});

module.exports = router;