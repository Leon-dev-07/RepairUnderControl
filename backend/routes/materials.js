const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');
const router = express.Router();
router.use(auth);

// Все материалы комнаты
router.get('/room/:roomId', async (req, res) => {
    const [rows] = await pool.query(
        `SELECT m.* FROM materials m
         JOIN rooms r ON m.room_id = r.id
         JOIN objects o ON r.object_id = o.id
         WHERE o.user_id = ? AND r.id = ?`,
        [req.userId, req.params.roomId]
    );
    res.json(rows);
});

// Создать материал + автоматический расход
router.post('/', async (req, res) => {
    const { room_id, name, quantity, unit, price } = req.body;
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [own] = await conn.query(
            `SELECT r.id FROM rooms r JOIN objects o ON r.object_id = o.id
             WHERE r.id = ? AND o.user_id = ?`,
            [room_id, req.userId]
        );
        if (!own.length) throw new Error('Нет доступа');

        const [ins] = await conn.query(
            'INSERT INTO materials (room_id, name, quantity, unit, price) VALUES (?, ?, ?, ?, ?)',
            [room_id, name, quantity, unit, price]
        );
        const materialId = ins.insertId;

        // Автоматический расход на покупку
        await conn.query(
            `INSERT INTO expenses (room_id, material_id, amount, date, category)
             VALUES (?, ?, ?, CURDATE(), ?)`,
            [room_id, materialId, quantity * price, `Покупка: ${name}`]
        );

        await conn.commit();
        res.status(201).json({ id: materialId, room_id, name, quantity, unit, price });
    } catch (e) {
        await conn.rollback();
        console.error(e);
        res.status(500).json({ error: e.message || 'Ошибка сервера' });
    } finally {
        conn.release();
    }
});

// Обновить материал + пересчёт расхода
router.put('/:id', async (req, res) => {
    const { name, quantity, unit, price } = req.body;
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [own] = await conn.query(
            `SELECT m.id, m.room_id FROM materials m
             JOIN rooms r ON m.room_id = r.id
             JOIN objects o ON r.object_id = o.id
             WHERE m.id = ? AND o.user_id = ?`,
            [req.params.id, req.userId]
        );
        if (!own.length) throw new Error('Не найдено');

        await conn.query(
            'UPDATE materials SET name = ?, quantity = ?, unit = ?, price = ? WHERE id = ?',
            [name, quantity, unit, price, req.params.id]
        );

        // Обновить связанный расход на покупку
        await conn.query(
            `UPDATE expenses SET amount = ?, category = ?
             WHERE material_id = ? AND category LIKE 'Покупка:%'`,
            [quantity * price, `Покупка: ${name}`, req.params.id]
        );

        await conn.commit();
        res.json({ id: Number(req.params.id), name, quantity, unit, price });
    } catch (e) {
        await conn.rollback();
        res.status(500).json({ error: e.message });
    } finally {
        conn.release();
    }
});

// Удалить материал + связанный расход
router.delete('/:id', async (req, res) => {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [own] = await conn.query(
            `SELECT m.id FROM materials m
             JOIN rooms r ON m.room_id = r.id
             JOIN objects o ON r.object_id = o.id
             WHERE m.id = ? AND o.user_id = ?`,
            [req.params.id, req.userId]
        );
        if (!own.length) throw new Error('Не найдено');

        // Удаляем расход, связанный с материалом
        await conn.query('DELETE FROM expenses WHERE material_id = ?', [req.params.id]);
        await conn.query('DELETE FROM materials WHERE id = ?', [req.params.id]);

        await conn.commit();
        res.json({ ok: true });
    } catch (e) {
        await conn.rollback();
        res.status(500).json({ error: e.message });
    } finally {
        conn.release();
    }
});

module.exports = router;
