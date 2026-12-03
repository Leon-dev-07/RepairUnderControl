const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Статика: загруженные фото + сам фронтенд
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Роуты
app.use('/api/auth', require('./routes/auth'));
app.use('/api/objects', require('./routes/objects'));
app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/executors', require('./routes/executors'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/materials', require('./routes/materials'));
app.use('/api/expenses', require('./routes/expenses'));
app.use('/api/photos', require('./routes/photos'));

// Health check
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Fallback — отдаём index.html на любой не-API путь
app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Сервер: http://localhost:${PORT}`));