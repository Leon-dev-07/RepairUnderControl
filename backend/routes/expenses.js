const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');
const router = express.Router();
router.use(auth);

// Все расходы комнаты
router.get('/room/:roomId', async (req, res) => {
    const [rows] = await pool.query(
        `SELECT e.* FROM expenses e
         JOIN rooms r ON e.room_id = r.id
         JOIN objects o ON r.object_id = o.id
         WHERE o.user_id = ? AND r.id = ?`,
        [req.userId, req.params.roomId]
    );
    res.json(rows);
});

// Создать расход (деньги)
router.post('/', async (req, res) => {
    const { room_id, amount, date, category } = req.body;
    const [own] = await pool.query(
        `SELECT r.id FROM rooms r JOIN objects o ON r.object_id = o.id
         WHERE r.id = ? AND o.user_id = ?`,
        [room_id, req.userId]
    );
    if (!own.length) return res.status(403).json({ error: 'Нет доступа' });
    const [r] = await pool.query(
        'INSERT INTO expenses (room_id, amount, date, category) VALUES (?, ?, ?, ?)',
        [room_id, amount, date, category]
    );
    res.status(201).json({ id: r.insertId, room_id, amount, date, category });
});

// Списание материала (уменьшает quantity, но НЕ добавляет денег в расходы)
router.post('/spend-material', async (req, res) => {
    const { material_id, quantity } = req.body;
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [rows] = await conn.query(
            `SELECT m.*, r.id AS room_id FROM materials m
             JOIN rooms r ON m.room_id = r.id
             JOIN objects o ON r.object_id = o.id
             WHERE m.id = ? AND o.user_id = ?`,
            [material_id, req.userId]
        );
        if (!rows.length) throw new Error('Материал не найден');
        const mat = rows[0];
        if (quantity > mat.quantity) throw new Error(`Доступно только ${mat.quantity} ${mat.unit}`);

        // Уменьшаем остаток на складе
        const newQty = mat.quantity - quantity;
        await conn.query('UPDATE materials SET quantity = ? WHERE id = ?', [newQty, material_id]);

        // Записываем в историю как факт списания, но СУММА = 0, чтобы не задваивать расходы
        const [r] = await conn.query(
            `INSERT INTO expenses (room_id, material_id, amount, date, category)
             VALUES (?, ?, ?, CURDATE(), ?)`,
            [mat.room_id, material_id, 0, `Списание: ${quantity} ${mat.unit} - ${mat.name}`]
        );

        await conn.commit();
        res.status(201).json({ id: r.insertId, remaining: newQty });
    } catch (e) {
        await conn.rollback();
        res.status(400).json({ error: e.message });
    } finally {
        conn.release();
    }
});

router.put('/:id', async (req, res) => {
    const { amount, date, category } = req.body;
    const [r] = await pool.query(
        `UPDATE expenses e JOIN rooms r ON e.room_id = r.id
         JOIN objects o ON r.object_id = o.id
         SET e.amount = ?, e.date = ?, e.category = ?
         WHERE e.id = ? AND o.user_id = ?`,
        [amount, date, category, req.params.id, req.userId]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Не найдено' });
    res.json({ id: Number(req.params.id), amount, date, category });
});

// Удалить расход. Если это списание материала — вернуть материал на склад
router.delete('/:id', async (req, res) => {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [rows] = await conn.query(
            `SELECT e.* FROM expenses e
             JOIN rooms r ON e.room_id = r.id
             JOIN objects o ON r.object_id = o.id
             WHERE e.id = ? AND o.user_id = ?`,
            [req.params.id, req.userId]
        );
        if (!rows.length) throw new Error('Не найдено');
        const exp = rows[0];

        // Если это списание — вернуть материал
        if (exp.category && exp.category.startsWith('Списание:') && exp.material_id) {
            // Извлекаем количество из строки category (например, из "Списание: 2 шт - плитка" достаем 2)
            const match = exp.category.match(/^Списание:\s*([\d.]+)/);
            const returnedQty = match ? parseFloat(match[1]) : 0;
            
            if (returnedQty > 0) {
                await conn.query(
                    'UPDATE materials SET quantity = quantity + ? WHERE id = ?',
                    [returnedQty, exp.material_id]
                );
            }
        }

        await conn.query('DELETE FROM expenses WHERE id = ?', [req.params.id]);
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