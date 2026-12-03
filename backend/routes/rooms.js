const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');
const router = express.Router();
router.use(auth);

router.get('/object/:objectId', async (req, res) => {
    const [rows] = await pool.query(
        `SELECT r.* FROM rooms r
         JOIN objects o ON r.object_id = o.id
         WHERE o.user_id = ? AND o.id = ?`,
        [req.userId, req.params.objectId]
    );
    res.json(rows);
});

router.post('/', async (req, res) => {
    const { object_id, name, area } = req.body;
    const [own] = await pool.query('SELECT id FROM objects WHERE id = ? AND user_id = ?', [object_id, req.userId]);
    if (!own.length) return res.status(403).json({ error: 'Нет доступа' });

    const [r] = await pool.query(
        'INSERT INTO rooms (object_id, name, area) VALUES (?, ?, ?)',
        [object_id, name, area || null]
    );
    res.status(201).json({ id: r.insertId, object_id, name, area });
});

router.put('/:id', async (req, res) => {
    const { name, area } = req.body;
    const [r] = await pool.query(
        `UPDATE rooms r JOIN objects o ON r.object_id = o.id
         SET r.name = ?, r.area = ?
         WHERE r.id = ? AND o.user_id = ?`,
        [name, area, req.params.id, req.userId]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Не найдено' });
    res.json({ id: Number(req.params.id), name, area });
});

router.delete('/:id', async (req, res) => {
    const [r] = await pool.query(
        `DELETE r FROM rooms r JOIN objects o ON r.object_id = o.id
         WHERE r.id = ? AND o.user_id = ?`,
        [req.params.id, req.userId]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Не найдено' });
    res.json({ ok: true });
});

module.exports = router;