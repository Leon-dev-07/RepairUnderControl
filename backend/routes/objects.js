const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');
const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM objects WHERE user_id = ?', [req.userId]);
    res.json(rows);
});

router.post('/', async (req, res) => {
    const { name, address, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Название обязательно' });
    const [r] = await pool.query(
        'INSERT INTO objects (user_id, name, address, description) VALUES (?, ?, ?, ?)',
        [req.userId, name, address || null, description || null]
    );
    res.status(201).json({ id: r.insertId, name, address, description });
});

router.put('/:id', async (req, res) => {
    const { name, address, description } = req.body;
    const [r] = await pool.query(
        'UPDATE objects SET name = ?, address = ?, description = ? WHERE id = ? AND user_id = ?',
        [name, address, description, req.params.id, req.userId]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Не найдено' });
    res.json({ id: Number(req.params.id), name, address, description });
});

router.delete('/:id', async (req, res) => {
    const [r] = await pool.query('DELETE FROM objects WHERE id = ? AND user_id = ?', [req.params.id, req.userId]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Не найдено' });
    res.json({ ok: true });
});

module.exports = router;