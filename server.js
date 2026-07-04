const express = require('express');
const cors = require('cors');
const fs = require('fs');
const app = express();

app.use(cors());
app.use(express.json());

const DB_FILE = './database.json';

// Загрузка базы
function loadDB() {
    try {
        if (fs.existsSync(DB_FILE)) {
            return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        }
    } catch(e) {}
    
    return {
        users: {
            'admin': {
                login: 'admin',
                password: 'ANID48777@',
                callsign: 'Центр',
                rank: 'Генерал-полковник',
                avatar: '',
                about: 'Администратор системы',
                isAdmin: true,
                medals: []
            }
        },
        messages: [],
        privateMessages: {},
        online: {}
    };
}

function saveDB(db) {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

let DB = loadDB();

// Регистрация
app.post('/register', (req, res) => {
    const { login, password } = req.body;
    
    if (!login || !password) {
        return res.json({ error: 'Заполните все поля' });
    }
    
    if (DB.users[login]) {
        return res.json({ error: 'Логин занят' });
    }
    
    DB.users[login] = {
        login,
        password,
        callsign: login,
        rank: 'Рядовой',
        avatar: '',
        about: '',
        isAdmin: false,
        medals: []
    };
    
    saveDB(DB);
    res.json({ success: true, user: DB.users[login] });
});

// Вход
app.post('/login', (req, res) => {
    const { login, password } = req.body;
    const user = DB.users[login];
    
    if (!user || user.password !== password) {
        return res.json({ error: 'Неверный логин или пароль' });
    }
    
    res.json({ success: true, user });
});

// Получить сообщения
app.get('/messages', (req, res) => {
    res.json(DB.messages);
});

// Отправить сообщение
app.post('/messages', (req, res) => {
    const { from, callsign, rank, avatar, text } = req.body;
    
    DB.messages.push({
        from, callsign, rank, avatar, text,
        time: new Date().toISOString()
    });
    
    if (DB.messages.length > 200) {
        DB.messages = DB.messages.slice(-200);
    }
    
    saveDB(DB);
    res.json({ success: true });
});

// Получить пользователей
app.get('/users', (req, res) => {
    const users = Object.values(DB.users).map(u => ({
        login: u.login,
        callsign: u.callsign,
        rank: u.rank,
        avatar: u.avatar,
        about: u.about,
        isAdmin: u.isAdmin,
        medals: u.medals
    }));
    res.json(users);
});

// Обновить профиль
app.post('/profile', (req, res) => {
    const { login, callsign, avatar, about } = req.body;
    
    if (DB.users[login]) {
        DB.users[login].callsign = callsign || login;
        DB.users[login].avatar = avatar || '';
        DB.users[login].about = about || '';
        saveDB(DB);
        res.json({ success: true, user: DB.users[login] });
    } else {
        res.json({ error: 'Пользователь не найден' });
    }
});

// Выдать звание
app.post('/rank', (req, res) => {
    const { adminLogin, targetLogin, rank } = req.body;
    
    if (!DB.users[adminLogin]?.isAdmin) {
        return res.json({ error: 'Нет прав' });
    }
    
    if (DB.users[targetLogin]) {
        DB.users[targetLogin].rank = rank;
        saveDB(DB);
        res.json({ success: true });
    }
});

// Выдать медаль
app.post('/medal', (req, res) => {
    const { adminLogin, targetLogin, name, reason } = req.body;
    
    if (!DB.users[adminLogin]?.isAdmin) {
        return res.json({ error: 'Нет прав' });
    }
    
    if (DB.users[targetLogin]) {
        if (!DB.users[targetLogin].medals) DB.users[targetLogin].medals = [];
        DB.users[targetLogin].medals.push({ name, reason, date: new Date().toISOString() });
        saveDB(DB);
        res.json({ success: true });
    }
});

// Личные сообщения
app.get('/private/:user1/:user2', (req, res) => {
    const key = [req.params.user1, req.params.user2].sort().join('_');
    res.json(DB.privateMessages[key] || []);
});

app.post('/private', (req, res) => {
    const { from, to, callsign, rank, avatar, text } = req.body;
    const key = [from, to].sort().join('_');
    
    if (!DB.privateMessages[key]) DB.privateMessages[key] = [];
    
    DB.privateMessages[key].push({
        from, callsign, rank, avatar, text,
        time: new Date().toISOString()
    });
    
    saveDB(DB);
    res.json({ success: true });
});

// Онлайн статус
app.post('/online', (req, res) => {
    const { login } = req.body;
    DB.online[login] = Date.now();
    saveDB(DB);
    res.json({ success: true });
});

app.get('/online', (req, res) => {
    const online = {};
    Object.entries(DB.online).forEach(([login, time]) => {
        if (Date.now() - time < 30000) online[login] = true;
    });
    res.json(online);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log('Сервер запущен на порту ' + PORT);
});