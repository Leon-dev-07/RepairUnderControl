const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');
require('dotenv').config();
const router = express.Router();

router.post('/register', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email и пароль обязательны' });
    if (password.length < 4) return res.status(400).json({ error: 'Пароль от 4 символов' });
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
    return res.status(400).json({ error: 'Введите корректный email (например, user@mail.ru)' });}

    try {
        const [exists] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
        if (exists.length) return res.status(409).json({ error: 'Пользователь уже существует' });

        const hash = await bcrypt.hash(password, 10);
        const [result] = await pool.query(
            'INSERT INTO users (email, password_hash) VALUES (?, ?)',
            [email, hash]
        );
        const token = jwt.sign(
            { id: result.insertId, email },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES }
        );
        res.json({ token, email });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

router.post('/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
        if (!rows.length) return res.status(401).json({ error: 'Пользователь не найден' });

        const user = rows[0];
        const ok = await bcrypt.compare(password, user.password_hash);
        if (!ok) return res.status(401).json({ error: 'Неверный пароль' });

        const token = jwt.sign(
            { id: user.id, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES }
        );
        res.json({ token, email: user.email });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

const fs = require('fs');
const path = require('path');
const auth = require('../middleware/auth');

// Удаление собственного аккаунта
router.delete('/me', auth, async (req, res) => {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        // 1. Находим все фото пользователя, чтобы удалить файлы с диска
        const [photos] = await conn.query(
            `SELECT p.file_path FROM photos p
             JOIN rooms r ON p.room_id = r.id
             JOIN objects o ON r.object_id = o.id
             WHERE o.user_id = ?`,
            [req.userId]
        );

        // 2. Удаляем физические файлы
        for (const photo of photos) {
            const absPath = path.join(__dirname, '..', photo.file_path.replace(/^\//, ''));
            if (fs.existsSync(absPath)) {
                fs.unlinkSync(absPath);
            }
        }

        // 3. Удаляем пользователя (каскад сработает автоматически)
        const [result] = await conn.query('DELETE FROM users WHERE id = ?', [req.userId]);

        if (!result.affectedRows) {
            await conn.rollback();
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        await conn.commit();
        res.json({ ok: true, message: 'Аккаунт и все данные удалены' });
    } catch (e) {
        await conn.rollback();
        console.error(e);
        res.status(500).json({ error: 'Ошибка сервера' });
    } finally {
        conn.release();
    }
});

module.exports = router;