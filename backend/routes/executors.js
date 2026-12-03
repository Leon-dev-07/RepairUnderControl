const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');
const router = express.Router();
router.use(auth);

router.get('/object/:objectId', async (req, res) => {
    const [rows] = await pool.query(
        `SELECT e.* FROM executors e
         JOIN objects o ON e.object_id = o.id
         WHERE o.user_id = ? AND o.id = ?`,
        [req.userId, req.params.objectId]
    );
    res.json(rows);
});

router.post('/', async (req, res) => {
    const { object_id, name, contact, specialization } = req.body;
    const [own] = await pool.query('SELECT id FROM objects WHERE id = ? AND user_id = ?', [object_id, req.userId]);
    if (!own.length) return res.status(403).json({ error: 'Нет доступа' });
    const [r] = await pool.query(
        'INSERT INTO executors (object_id, name, contact, specialization) VALUES (?, ?, ?, ?)',
        [object_id, name, contact || null, specialization || null]
    );
    res.status(201).json({ id: r.insertId, object_id, name, contact, specialization });
});

router.put('/:id', async (req, res) => {
    const { name, contact, specialization } = req.body;
    const [r] = await pool.query(
        `UPDATE executors e JOIN objects o ON e.object_id = o.id
         SET e.name = ?, e.contact = ?, e.specialization = ?
         WHERE e.id = ? AND o.user_id = ?`,
        [name, contact, specialization, req.params.id, req.userId]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Не найдено' });
    res.json({ id: Number(req.params.id), name, contact, specialization });
});

router.delete('/:id', async (req, res) => {
    const [r] = await pool.query(
        `DELETE e FROM executors e JOIN objects o ON e.object_id = o.id
         WHERE e.id = ? AND o.user_id = ?`,
        [req.params.id, req.userId]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Не найдено' });
    res.json({ ok: true });
});

module.exports = router;