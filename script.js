// ==========================================
// 1. ИНИЦИАЛИЗАЦИЯ И ДЕМО-ДАННЫЕ
// ==========================================
let db = JSON.parse(localStorage.getItem('repair_app_db'));

if (!db) {
    db = {
        users: [{ email: 'anna@example.com', password: '123' }],
        objects: [{ id: 1, userEmail: 'anna@example.com', name: 'Квартира на Ленина', address: 'ул. Ленина, д. 10', description: 'Ремонт под ключ' }],
        rooms: [{ id: 1, objectId: 1, name: 'Кухня', area: 12.5 }],
        executors: [{ id: 1, objectId: 1, name: 'Иван Петров', contact: '+7 900 123-45-67', specialization: 'Электрик' }],
        tasks: [{ id: 1, roomId: 1, executorId: 1, name: 'Заменить проводку', desc: 'Полная замена', due: '2026-11-01', done: false }],
        materials: [{ id: 1, roomId: 1, name: 'Обои', qty: 5, initialQty: 5, unit: 'м', price: 1200 }],
        expenses: [{ id: 1, roomId: 1, type: 'money', amount: 6000, date: '2026-10-01', category: 'Материалы' }]
    };
    saveDB();
}
if (!db.users) { db.users = []; saveDB(); }

const demoData = {
    objects: [{ id: 'demo-1', isDemo: true, name: 'Демо-квартира (Пример)', address: 'ул. Примерная, д. 1', description: 'Посмотрите, как работает приложение' }],
    rooms: [{ id: 'demo-r1', objectId: 'demo-1', name: 'Демо-Кухня', area: 15 }],
    executors: [{ id: 'demo-e1', objectId: 'demo-1', name: 'Мастер Иван', contact: '+7 999 111-22-33', specialization: 'Сантехник' }],
    tasks: [{ id: 'demo-t1', roomId: 'demo-r1', executorId: 'demo-e1', name: 'Пример задачи: Поклеить обои', desc: 'Для сохранения нужна регистрация', due: '2026-12-01', done: false }],
    materials: [{ id: 'demo-m1', roomId: 'demo-r1', name: 'Обои (пример)', qty: 5, initialQty: 5, unit: 'рул', price: 2000 }],
    expenses: [{ id: 'demo-ex1', roomId: 'demo-r1', type: 'money', amount: 10000, date: '2026-10-01', category: 'Демо-расход' }]
};

function saveDB() { localStorage.setItem('repair_app_db', JSON.stringify(db)); }

let currentSession = JSON.parse(localStorage.getItem('repair_session')) || { isAuth: false, email: null };

let state = {
    isAuth: currentSession.isAuth,
    userEmail: currentSession.email,
    authMode: 'login',
    screen: 'auth',
    currentObjectId: null,
    currentRoomId: null,
    currentTab: 'tasks',
    currentObjectTab: 'rooms',
    modal: { type: null, editId: null }
};

// ==========================================
// 2. УТИЛИТЫ И АВТОРИЗАЦИЯ
// ==========================================
function showToast(message) {
    const toast = document.getElementById('toast');
    toast.innerText = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function formatDate(dateStr) {
    if(!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('ru-RU');
}

function toggleAuthMode(e) {
    e.preventDefault();
    state.authMode = state.authMode === 'login' ? 'register' : 'login';
    const btn = document.getElementById('btn-auth-submit');
    const toggleText = document.getElementById('auth-toggle-text');
    const toggleLink = document.getElementById('auth-toggle-link');
    if (state.authMode === 'register') {
        btn.innerText = 'Зарегистрироваться'; toggleText.innerText = 'Уже есть аккаунт?'; toggleLink.innerText = 'Войти';
    } else {
        btn.innerText = 'Войти'; toggleText.innerText = 'Нет аккаунта?'; toggleLink.innerText = 'Зарегистрироваться';
    }
}

function handleAuth() {
    const email = document.getElementById('auth-email').value.trim().toLowerCase();
    const pass = document.getElementById('auth-pass').value;
    if (!email || !pass) return showToast('Заполните email и пароль');
    if (!email.includes('@')) return showToast('Введите корректный email');

    if (state.authMode === 'register') {
        if (db.users.find(u => u.email === email)) return showToast('Пользователь уже существует');
        db.users.push({ email: email, password: pass }); saveDB();
        completeLogin(email); showToast('Регистрация успешна!');
    } else {
        const user = db.users.find(u => u.email === email);
        if (!user) return showToast('Пользователь не найден. Зарегистрируйтесь.');
        if (user.password !== pass) return showToast('Неверный пароль');
        completeLogin(email); showToast('Добро пожаловать!');
    }
}

function completeLogin(email) {
    state.isAuth = true; state.userEmail = email;
    localStorage.setItem('repair_session', JSON.stringify({ isAuth: true, email: email }));
    document.getElementById('header-user').innerText = email;
    document.getElementById('header-user').style.background = 'var(--camel)';
    document.getElementById('auth-email').value = ''; document.getElementById('auth-pass').value = '';
    changeScreen('home'); renderHome();
}

function loginGuest() {
    state.isAuth = false; state.userEmail = null;
    localStorage.removeItem('repair_session');
    document.getElementById('header-user').innerText = 'Гость (Демо)';
    document.getElementById('header-user').style.background = 'var(--cocoa)';
    changeScreen('home'); renderHome();
}

function logout() {
    if (confirm('Вы уверены, что хотите выйти?')) {
        state.isAuth = false; state.userEmail = null; state.currentObjectId = null; state.currentRoomId = null;
        localStorage.removeItem('repair_session'); changeScreen('auth');
    }
}

// ==========================================
// 3. НАВИГАЦИЯ И ПЕРЕКЛЮЧЕНИЕ ЭКРАНОВ
// ==========================================
function changeScreen(screenName) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(`screen-${screenName}`).classList.add('active');
    const header = document.getElementById('app-header');
    const backBtn = document.getElementById('btn-back');
    const logoutBtn = document.getElementById('btn-logout');
    
    if (screenName === 'auth') {
        header.classList.add('hidden');
    } else {
        header.classList.remove('hidden');
        backBtn.classList.toggle('hidden', screenName === 'home');
        logoutBtn.classList.toggle('hidden', screenName !== 'home');
        if (screenName === 'home') document.getElementById('header-title').innerText = 'Мои объекты';
    }
    state.screen = screenName;
}

function goBack() {
    if (state.screen === 'room') navigateToObject(state.currentObjectId);
    else if (state.screen === 'object') changeScreen('home');
}

function navigateToObject(objId) {
    state.currentObjectId = objId;
    // Ищем в базе ИЛИ в демо-данных
    const obj = state.isAuth 
        ? db.objects.find(o => String(o.id) === String(objId)) 
        : demoData.objects.find(o => String(o.id) === String(objId));
        
    if (obj) document.getElementById('header-title').innerText = obj.name;
    state.currentObjectTab = 'rooms';
    switchObjectTab('rooms'); changeScreen('object');
}

function navigateToRoom(roomId) {
    state.currentRoomId = roomId;
    const room = state.isAuth 
        ? db.rooms.find(r => String(r.id) === String(roomId)) 
        : demoData.rooms.find(r => String(r.id) === String(roomId));
        
    if (room) document.getElementById('header-title').innerText = room.name;
    state.currentTab = 'tasks';
    document.querySelectorAll('#screen-room .tab').forEach((t, i) => t.classList.toggle('active', i === 0));
    changeScreen('room'); renderRoom();
}

function switchObjectTab(tab) {
    state.currentObjectTab = tab;
    document.getElementById('tab-btn-rooms').classList.toggle('active', tab === 'rooms');
    document.getElementById('tab-btn-executors').classList.toggle('active', tab === 'executors');
    document.getElementById('object-tab-rooms').style.display = tab === 'rooms' ? 'flex' : 'none';
    document.getElementById('object-tab-executors').style.display = tab === 'executors' ? 'flex' : 'none';
    if (tab === 'rooms') renderObject(); else renderExecutors();
}

function switchTab(tab, event) {
    state.currentTab = tab;
    document.querySelectorAll('#screen-room .tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active'); renderRoom();
}

// ==========================================
// 4. РЕНДЕРИНГ ЭКРАНОВ (ГЛАВНАЯ, ОБЪЕКТЫ)
// ==========================================
function renderHome() {
    const list = document.getElementById('objects-list');
    let html = '';
    const myObjects = state.isAuth ? db.objects.filter(o => o.userEmail === state.userEmail) : demoData.objects;
    
    if(myObjects.length === 0) html = `<div class="empty-state">Объектов пока нет</div>`;
    
    myObjects.forEach(obj => {
        html += `
            <div class="card">
                <div class="card-content" onclick="navigateToObject('${obj.id}')">
                    <h3>${obj.name}</h3>
                    <p>${obj.address || 'Адрес не указан'}</p>
                </div>
                <div class="card-actions">
                    <button class="action-btn" title="Редактировать" onclick="openModal('object', '${obj.id}')">✎</button>
                    <button class="action-btn delete" title="Удалить" onclick="deleteItem('objects', '${obj.id}')">✕</button>
                </div>
            </div>
        `;
    });
    list.innerHTML = html;
}

function renderObject() {
    const list = document.getElementById('rooms-list');
    const sourceRooms = state.isAuth ? db.rooms : demoData.rooms;
    const sourceTasks = state.isAuth ? db.tasks : demoData.tasks;
    
    const rooms = sourceRooms.filter(r => String(r.objectId) === String(state.currentObjectId));
    let html = ''; let totalTasks = 0; let doneTasks = 0;
    
    rooms.forEach(room => {
        const roomTasks = sourceTasks.filter(t => String(t.roomId) === String(room.id));
        const roomDone = roomTasks.filter(t => t.done).length;
        totalTasks += roomTasks.length; doneTasks += roomDone;
        const progress = roomTasks.length > 0 ? Math.round((roomDone / roomTasks.length) * 100) : 0;

        html += `
            <div class="card">
                <div class="card-content" onclick="navigateToRoom('${room.id}')">
                    <h3>${room.name}</h3>
                    <p>Площадь: ${room.area || 0} м²</p>
                    <div class="progress-bar"><div class="progress-fill" style="width: ${progress}%"></div></div>
                </div>
                <div class="card-actions">
                    <button class="action-btn" title="Редактировать" onclick="openModal('room', '${room.id}')">✎</button>
                    <button class="action-btn delete" title="Удалить" onclick="deleteItem('rooms', '${room.id}')">✕</button>
                </div>
            </div>
        `;
    });
    
    if (rooms.length === 0) html = `<div class="empty-state">Помещений пока нет</div>`;
    const objProgress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
    const objProgressHtml = `
        <div style="margin-bottom: 16px; background: var(--white); padding: 12px; border-radius: 8px; border: 1px solid var(--khaki);">
            <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:bold; color: var(--espresso); margin-bottom: 8px;">
                <span>Общий прогресс объекта</span><span>${objProgress}%</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width: ${objProgress}%"></div></div>
        </div>
    `;
    list.innerHTML = objProgressHtml + html;
}

function renderExecutors() {
    const list = document.getElementById('executors-list');
    const sourceExecutors = state.isAuth ? db.executors : demoData.executors;
    const executors = sourceExecutors.filter(e => String(e.objectId) === String(state.currentObjectId));
    let html = '';
    if (executors.length === 0) html = `<div class="empty-state">Исполнителей пока нет</div>`;
    executors.forEach(ex => {
        html += `
            <div class="card">
                <div class="card-content" style="cursor:default;">
                    <h3>${ex.name}</h3>
                    <p>${ex.specialization || 'Специализация не указана'}</p>
                    <p>${ex.contact || 'Контакты не указаны'}</p>
                </div>
                <div class="card-actions">
                    <button class="action-btn" title="Редактировать" onclick="openModal('executor', '${ex.id}')">✎</button>
                    <button class="action-btn delete" title="Удалить" onclick="deleteItem('executors', '${ex.id}')">✕</button>
                </div>
            </div>
        `;
    });
    list.innerHTML = html;
}

// ==========================================
// 5. РЕНДЕРИНГ ПОМЕЩЕНИЯ (ВКЛАДКИ)
// ==========================================
function renderRoom() {
    const container = document.getElementById('room-content');
    let html = '';
    const sourceTasks = state.isAuth ? db.tasks : demoData.tasks;
    const sourceMaterials = state.isAuth ? db.materials : demoData.materials;
    const sourceExpenses = state.isAuth ? db.expenses : demoData.expenses;
    const sourceExecutors = state.isAuth ? db.executors : demoData.executors;

    if (state.currentTab === 'tasks') {
        const tasks = sourceTasks.filter(t => String(t.roomId) === String(state.currentRoomId));
        if (tasks.length === 0) html += `<div class="empty-state">Задач нет</div>`;
        tasks.forEach(task => {
            const exec = sourceExecutors.find(e => String(e.id) === String(task.executorId));
            const execName = exec ? exec.name : 'Не назначен';
            html += `
                <div class="task-item ${task.done ? 'done' : ''}">
                    <input type="checkbox" title="Отметить выполнение" ${task.done ? 'checked' : ''} onchange="toggleTask('${task.id}')">
                    <div class="task-name">
                        <b>${task.name}</b><br>
                        <small style="color:var(--camel);">${task.desc || ''} ${task.due ? '| До: '+formatDate(task.due) : ''}</small><br>
                        <small>👤 ${execName}</small>
                    </div>
                    <div class="card-actions">
                        <button class="action-btn" title="Редактировать" onclick="openModal('task', '${task.id}')">✎</button>
                        <button class="action-btn delete" title="Удалить" onclick="deleteItem('tasks', '${task.id}')">✕</button>
                    </div>
                </div>
            `;
        });
        html += `<div class="mt-auto"><button class="btn btn-outline" onclick="openModal('task')">+ Добавить задачу</button></div>`;
    } 
    else if (state.currentTab === 'materials') {
        const materials = sourceMaterials.filter(m => String(m.roomId) === String(state.currentRoomId));
        if (materials.length === 0) html += `<div class="empty-state">Материалов нет</div>`;
        else {
            html += `<div>`;
            materials.forEach(m => {
                const isLow = m.qty < (m.initialQty || m.qty);
                html += `
                <div class="list-row" style="${isLow ? 'border-left: 4px solid var(--camel);' : ''}">
                    <div class="list-row-info">
                        <b>${m.name}</b>
                        <small>Остаток: <span style="color:${m.qty <= 0 ? 'var(--danger)' : 'var(--cocoa)'}">${m.qty} ${m.unit}</span> (Куплено: ${m.initialQty || m.qty})</small>
                    </div>
                    <div style="display:flex; align-items:center; gap:12px;">
                        <b>${(m.initialQty || m.qty) * m.price} ₽</b>
                        <div class="card-actions">
                            <button class="action-btn" title="Редактировать" onclick="openModal('material', '${m.id}')">✎</button>
                            <button class="action-btn delete" title="Удалить" onclick="deleteItem('materials', '${m.id}')">✕</button>
                        </div>
                    </div>
                </div>`;
            });
            html += `</div>`;
        }
        html += `<div class="mt-auto"><button class="btn btn-outline" onclick="openModal('material')">+ Добавить материал</button></div>`;
    }
    else if (state.currentTab === 'expenses') {
        const expenses = sourceExpenses.filter(e => String(e.roomId) === String(state.currentRoomId));
        const moneyExpenses = expenses.filter(e => !e.materialId);
        const total = moneyExpenses.reduce((sum, e) => sum + e.amount, 0);
        const categories = {};
        moneyExpenses.forEach(e => { categories[e.category] = (categories[e.category] || 0) + e.amount; });

        html += `<div style="background:var(--white); padding:16px; border-radius:12px; border:1px solid var(--khaki); margin-bottom:16px;">
                    <div style="font-weight:bold; color:var(--espresso); font-size:16px; margin-bottom:8px;">Потрачено денег: ${total} ₽</div>
                    ${Object.entries(categories).length > 0 ? `<div style="font-size:13px; color:var(--cocoa);">
                        ${Object.entries(categories).map(([cat, sum]) => `<div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>${cat}:</span> <b>${sum} ₽</b></div>`).join('')}
                    </div>` : ''}
                 </div>`;
        
        if (expenses.length === 0) html += `<div class="empty-state">Расходов нет</div>`;
        else {
            html += `<div>`;
            expenses.sort((a,b) => b.id - a.id).forEach(e => {
                if (!e.materialId) {
                    html += `
                    <div class="list-row">
                        <div class="list-row-info"><b>💵 ${e.category}</b><small>${formatDate(e.date)}</small></div>
                        <div style="display:flex; align-items:center; gap:12px;">
                            <b>${e.amount} ₽</b>
                            <div class="card-actions">
                                <button class="action-btn" title="Редактировать" onclick="openModal('expense', '${e.id}')">✎</button>
                                <button class="action-btn delete" title="Удалить" onclick="deleteItem('expenses', '${e.id}')">✕</button>
                            </div>
                        </div>
                    </div>`;
                } else {
                    const mat = sourceMaterials.find(m => String(m.id) === String(e.materialId));
                    const unit = mat ? mat.unit : 'ед.';
                    html += `
                    <div class="list-row border-dashed">
                        <div class="list-row-info"><b>📦 Списание: ${e.category}</b><small>${formatDate(e.date)}</small></div>
                        <div style="display:flex; align-items:center; gap:12px;">
                            <b style="color:var(--espresso);">-${e.amount} ${unit}</b>
                            <div class="card-actions">
                                <button class="action-btn delete" title="Отменить списание" onclick="deleteItem('expenses', '${e.id}')">✕</button>
                            </div>
                        </div>
                    </div>`;
                }
            });
            html += `</div>`;
        }
        html += `<div class="mt-auto">
            <button class="btn btn-outline" onclick="openModal('expense')">+ Добавить расход (Деньги)</button>
            <button class="btn btn-outline" style="margin-top:8px; border-color:var(--camel); color:var(--camel);" onclick="openModal('material_expense')">- Списать материал</button>
        </div>`;
    }
    else if (state.currentTab === 'photos') {
        html += `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
                <div style="background: var(--khaki); aspect-ratio: 1; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: var(--cocoa); position: relative;">
                    Пример фото
                    <button class="action-btn delete" style="position:absolute; top:4px; right:4px;" title="Удалить фото" onclick="deleteItem('photos', 'demo')">✕</button>
                </div>
            </div>
        <div class="mt-auto"><button class="btn btn-outline" onclick="openModal('photo')">+ Прикрепить фото</button></div>`;
    }
    container.innerHTML = html;
}

// ==========================================
// 6. МОДАЛЬНЫЕ ОКНА И СОХРАНЕНИЕ
// ==========================================
// ==========================================
// 5. МОДАЛЬНЫЕ ОКНА
// ==========================================
function openModal(type, editId = null) {
    if (!state.isAuth && editId) {
        return showToast('В демо-режиме редактирование недоступно');
    }

    state.modal = { type, editId };
    const overlay = document.getElementById('modal-overlay');
    const title = document.getElementById('modal-title');
    const fields = document.getElementById('modal-fields');
    const actions = document.getElementById('modal-actions');
    actions.style.display = 'flex';
    
    let html = '', item = null;
    
    if (editId) {
        const collection = type === 'object' ? 'objects' : type === 'room' ? 'rooms' : type === 'executor' ? 'executors' : type === 'task' ? 'tasks' : type === 'material' ? 'materials' : type === 'expense' ? 'expenses' : null;
        if (collection) {
            item = db[collection].find(i => String(i.id) === String(editId));
        }
    }

    if (type === 'object') {
        title.innerText = editId ? 'Редактировать объект' : 'Новый объект';
        html = `
            <div class="form-group"><label>Название *</label><input type="text" id="f-name" value="${item ? item.name : ''}" required></div>
            <div class="form-group"><label>Адрес</label><input type="text" id="f-address" value="${item ? item.address : ''}"></div>
            <div class="form-group"><label>Описание</label><textarea id="f-desc" rows="2">${item ? item.description : ''}</textarea></div>
        `;
    } else if (type === 'room') {
        title.innerText = editId ? 'Редактировать помещение' : 'Новое помещение';
        html = `
            <div class="form-group"><label>Название *</label><input type="text" id="f-name" value="${item ? item.name : ''}" required></div>
            <div class="form-group"><label>Площадь (м²)</label><input type="number" step="0.1" id="f-area" value="${item ? item.area : ''}"></div>
        `;
    } else if (type === 'executor') {
        title.innerText = editId ? 'Редактировать исполнителя' : 'Новый исполнитель';
        html = `
            <div class="form-group"><label>Имя *</label><input type="text" id="f-name" value="${item ? item.name : ''}" required></div>
            <div class="form-group"><label>Контакты</label><input type="text" id="f-contact" value="${item ? item.contact : ''}"></div>
            <div class="form-group"><label>Специализация</label><input type="text" id="f-spec" value="${item ? item.specialization : ''}"></div>
        `;
    } else if (type === 'task') {
        title.innerText = editId ? 'Редактировать задачу' : 'Новая задача';
        const sourceExecutors = state.isAuth ? db.executors : demoData.executors;
        const execs = sourceExecutors.filter(e => String(e.objectId) === String(state.currentObjectId));
        const execOptions = execs.map(e => `<option value="${e.id}" ${item && String(item.executorId) === String(e.id) ? 'selected' : ''}>${e.name}</option>`).join('');
        
        html = `
            <div class="form-group"><label>Название *</label><input type="text" id="f-name" value="${item ? item.name : ''}" required></div>
            <div class="form-group"><label>Описание</label><textarea id="f-desc" rows="2">${item ? item.desc : ''}</textarea></div>
            <div class="form-group"><label>Срок (до)</label><input type="date" id="f-due" value="${item ? item.due : ''}"></div>
            <div class="form-group"><label>Исполнитель</label><select id="f-executor"><option value="">-- Не назначен --</option>${execOptions}</select></div>
        `;
    } else if (type === 'material') {
        title.innerText = editId ? 'Редактировать материал' : 'Новый материал';
        html = `
            <div class="form-group"><label>Название *</label><input type="text" id="f-name" value="${item ? item.name : ''}" required></div>
            <div class="row">
                <div class="form-group" style="flex:1;"><label>Кол-во (Куплено) *</label><input type="number" step="0.1" id="f-qty" value="${item ? (item.initialQty || item.qty) : ''}" required></div>
                <div class="form-group" style="flex:1;"><label>Ед. изм. *</label><input type="text" id="f-unit" value="${item ? item.unit : ''}" placeholder="м, шт" required></div>
            </div>
            <div class="form-group"><label>Цена за ед. (₽) *</label><input type="number" id="f-price" value="${item ? item.price : ''}" required></div>
        `;
    } else if (type === 'expense') {
        title.innerText = editId ? 'Редактировать расход' : 'Новый расход (Деньги)';
        html = `
            <div class="form-group"><label>Сумма (₽) *</label><input type="number" id="f-amount" value="${item ? item.amount : ''}" required></div>
            <div class="form-group"><label>Дата *</label><input type="date" id="f-date" value="${item ? item.date : new Date().toISOString().split('T')[0]}" required></div>
            <div class="form-group"><label>Категория *</label><input type="text" id="f-category" value="${item ? item.category : ''}" placeholder="Материалы, Работы..." required></div>
        `;
    } else if (type === 'material_expense') {
        title.innerText = 'Списание материала';
        const sourceMaterials = state.isAuth ? db.materials : demoData.materials;
        const materials = sourceMaterials.filter(m => String(m.roomId) === String(state.currentRoomId) && m.qty > 0);
        
        if (materials.length === 0) {
            fields.innerHTML = `<div class="empty-state">Нет материалов для списания</div>`;
            actions.style.display = 'none'; overlay.classList.add('active'); return;
        }
        const options = materials.map(m => `<option value="${m.id}">${m.name} (остаток: ${m.qty} ${m.unit})</option>`).join('');
        html = `
            <div class="form-group"><label>Материал *</label><select id="f-material-id" required onchange="updateMaterialExpenseLabel()">${options}</select></div>
            <div class="form-group"><label>Количество к списанию *</label>
                <div style="display:flex; gap:8px; align-items:center;">
                    <input type="number" step="0.1" id="f-mat-qty" required min="0.1" style="flex:1;">
                    <span id="f-mat-unit" style="font-weight:bold;">ед.</span>
                </div>
            </div>
            <div class="form-group"><label>Дата *</label><input type="date" id="f-date" value="${new Date().toISOString().split('T')[0]}" required></div>
        `;
        setTimeout(updateMaterialExpenseLabel, 10);
    } else if (type === 'photo') {
        title.innerText = 'Новое фото';
        html = `<div class="form-group"><label>Файл</label><input type="file" accept="image/*" style="border:none; padding:0;"></div>
                <div class="form-group"><label>Комментарий</label><input type="text" id="f-comment"></div>`;
    }

    fields.innerHTML = html;
    overlay.classList.add('active');
}

function updateMaterialExpenseLabel() {
    const sel = document.getElementById('f-material-id');
    if (!sel) return;
    const matId = sel.value;
    const sourceMaterials = state.isAuth ? db.materials : demoData.materials;
    const mat = sourceMaterials.find(m => String(m.id) === String(matId));
    if (mat) {
        const unitSpan = document.getElementById('f-mat-unit'); if(unitSpan) unitSpan.innerText = mat.unit;
        const input = document.getElementById('f-mat-qty'); if(input) input.max = mat.qty;
    }
}

function closeModal() { document.getElementById('modal-overlay').classList.remove('active'); }

// ==========================================
// 7. СОХРАНЕНИЕ, УДАЛЕНИЕ И ЗАВЕРШЕНИЕ
// ==========================================
function saveData(e) {
    e.preventDefault();
    if (!state.isAuth) {
        closeModal();
        return showToast('В режиме гостя сохранение недоступно!');
    }

    const { type, editId } = state.modal;
    const isNew = !editId;
    const itemId = isNew ? Date.now() : editId; 
    let successMessage = isNew ? 'Успешно добавлено' : 'Изменения сохранены';

    if (type === 'object') {
        const data = { id: itemId, userEmail: state.userEmail, name: document.getElementById('f-name').value, address: document.getElementById('f-address').value, description: document.getElementById('f-desc').value };
        if (isNew) db.objects.push(data);
        else {
            const index = db.objects.findIndex(o => String(o.id) === String(itemId));
            if (index !== -1) db.objects[index] = data;
        }
    } 
    else if (type === 'room') {
        const data = { id: itemId, objectId: state.currentObjectId, name: document.getElementById('f-name').value, area: document.getElementById('f-area').value };
        if (isNew) db.rooms.push(data);
        else {
            const index = db.rooms.findIndex(r => String(r.id) === String(itemId));
            if (index !== -1) db.rooms[index] = data;
        }
    } 
    else if (type === 'executor') {
        const data = { id: itemId, objectId: state.currentObjectId, name: document.getElementById('f-name').value, contact: document.getElementById('f-contact').value, specialization: document.getElementById('f-spec').value };
        if (isNew) db.executors.push(data);
        else {
            const index = db.executors.findIndex(ex => String(ex.id) === String(itemId));
            if (index !== -1) db.executors[index] = data;
        }
    } 
    else if (type === 'task') {
        const execId = document.getElementById('f-executor').value;
        const oldTask = !isNew ? db.tasks.find(t => String(t.id) === String(itemId)) : null;
        const data = { 
            id: itemId, roomId: state.currentRoomId, executorId: execId ? Number(execId) : null, 
            name: document.getElementById('f-name').value, desc: document.getElementById('f-desc').value, 
            due: document.getElementById('f-due').value, done: isNew ? false : (oldTask ? oldTask.done : false) 
        };
        if (isNew) db.tasks.push(data);
        else {
            const index = db.tasks.findIndex(t => String(t.id) === String(itemId));
            if (index !== -1) db.tasks[index] = data;
        }
    } 
    else if (type === 'material') {
        const inputQty = Number(document.getElementById('f-qty').value);
        const inputPrice = Number(document.getElementById('f-price').value);
        const oldMat = !isNew ? db.materials.find(m => String(m.id) === String(itemId)) : null;
        
        let currentQty = inputQty;
        if (oldMat) {
            const spent = (oldMat.initialQty || oldMat.qty) - oldMat.qty;
            currentQty = inputQty - spent;
            if(currentQty < 0) currentQty = 0;
        }
        
        const data = { 
            id: itemId, roomId: state.currentRoomId, name: document.getElementById('f-name').value, 
            qty: currentQty, initialQty: inputQty, unit: document.getElementById('f-unit').value, price: inputPrice 
        };

        if (isNew) {
            db.materials.push(data);
            
            // АВТОМАТИЧЕСКОЕ ДОБАВЛЕНИЕ В РАСХОДЫ
            db.expenses.push({
                id: Date.now() + 1, // Небольшая задержка, чтобы ID не совпал с материалом
                roomId: state.currentRoomId,
                type: 'money',
                amount: inputQty * inputPrice,
                date: new Date().toISOString().split('T')[0],
                category: `Покупка: ${data.name}`,
                isAutoMaterial: true, // Флаг, чтобы знать, что это авторасход
                linkedMaterialId: data.id // Привязка к материалу
            });
        } else {
            const index = db.materials.findIndex(m => String(m.id) === String(itemId));
            if (index !== -1) db.materials[index] = data;
            
            // ПЕРЕСЧЕТ СУЩЕСТВУЮЩЕГО РАСХОДА ПРИ РЕДАКТИРОВАНИИ
            const expenseIndex = db.expenses.findIndex(ex => String(ex.linkedMaterialId) === String(itemId));
            if (expenseIndex !== -1) {
                db.expenses[expenseIndex].amount = inputQty * inputPrice;
                db.expenses[expenseIndex].category = `Покупка: ${data.name}`;
            }
        }
    } 
    else if (type === 'expense') {
        const data = { 
            id: itemId, roomId: state.currentRoomId, type: 'money', 
            amount: Number(document.getElementById('f-amount').value), 
            date: document.getElementById('f-date').value, 
            category: document.getElementById('f-category').value 
        };
        if (isNew) db.expenses.push(data);
        else {
            const index = db.expenses.findIndex(ex => String(ex.id) === String(itemId));
            if (index !== -1) db.expenses[index] = data;
        }
    } 
    else if (type === 'material_expense') {
        const matId = document.getElementById('f-material-id').value;
        const qtyToSpend = Number(document.getElementById('f-mat-qty').value);
        const date = document.getElementById('f-date').value;
        
        const mat = db.materials.find(m => String(m.id) === String(matId));
        
        if (qtyToSpend > mat.qty) {
            return showToast(`Ошибка: у вас только ${mat.qty} ${mat.unit}`);
        }

        mat.qty -= qtyToSpend;
        mat.qty = Number(mat.qty.toFixed(2));

        db.expenses.push({
            id: itemId, roomId: state.currentRoomId, type: 'material', amount: qtyToSpend,
            unit: mat.unit, date: date, category: mat.name, materialId: matId
        });
        successMessage = 'Материал успешно списан';
    }

    saveDB();
    closeModal();
    
    // Обновляем интерфейс
    if (type === 'object') {
        renderHome();
    } else if (type === 'room' || type === 'executor') {
        if(state.currentObjectTab === 'rooms') renderObject(); 
        else renderExecutors();
    } else if (state.screen === 'room') {
        renderRoom();
    }

    showToast(successMessage);
}

function deleteItem(collection, id) {
    if (!state.isAuth) return showToast('В демо-режиме удаление недоступно');
    
    if (confirm('Вы уверены, что хотите удалить запись?')) {
        
        // 1. Если удаляем РАСХОД (списание) — возвращаем материал на склад
        if (collection === 'expenses') {
            const exp = db.expenses.find(e => String(e.id) === String(id));
            if (exp && exp.materialId) {
                const mat = db.materials.find(m => String(m.id) === String(exp.materialId));
                if (mat) {
                    mat.qty += exp.amount;
                    mat.qty = Number(mat.qty.toFixed(2));
                }
            }
        }

        // 2. Если удаляем МАТЕРИАЛ — удаляем его автоматический расход на покупку
        if (collection === 'materials') {
            db.expenses = db.expenses.filter(ex => String(ex.linkedMaterialId) !== String(id));
        }

        // 3. Удаляем саму запись
        db[collection] = db[collection].filter(item => String(item.id) !== String(id));
        
        // 4. Каскадное удаление
        if (collection === 'objects') {
            const roomIds = db.rooms.filter(r => String(r.objectId) === String(id)).map(r => r.id);
            db.rooms = db.rooms.filter(r => String(r.objectId) !== String(id));
            db.executors = db.executors.filter(e => String(e.objectId) !== String(id));
            db.tasks = db.tasks.filter(t => !roomIds.includes(String(t.roomId)));
            db.materials = db.materials.filter(m => !roomIds.includes(String(m.roomId)));
            db.expenses = db.expenses.filter(e => !roomIds.includes(String(e.roomId)));
            renderHome();
        } else if (collection === 'rooms') {
            db.tasks = db.tasks.filter(t => String(t.roomId) !== String(id));
            db.materials = db.materials.filter(m => String(m.roomId) !== String(id));
            db.expenses = db.expenses.filter(e => String(e.roomId) !== String(id));
            renderObject();
        } else if (collection === 'executors') {
            db.tasks.forEach(t => { if(String(t.executorId) === String(id)) t.executorId = null; });
            renderExecutors();
        } else if (collection === 'tasks' || collection === 'materials' || collection === 'expenses') {
            renderRoom();
        }
        
        saveDB();
        showToast('Удалено');
    }
}

function toggleTask(id) {
    if (!state.isAuth) {
        showToast('В демо-режиме изменения не сохраняются');
        renderRoom(); // Возвращаем чекбокс в исходное состояние
        return;
    }
    const task = db.tasks.find(t => String(t.id) === String(id));
    if (task) { 
        task.done = !task.done; 
        saveDB();
        renderRoom(); 
    }
}

// Запуск приложения при загрузке страницы
window.onload = function() {
    if (state.isAuth) {
        document.getElementById('header-user').innerText = state.userEmail;
        document.getElementById('header-user').style.background = 'var(--camel)';
        changeScreen('home');
        renderHome();
    } else {
        changeScreen('auth');
    }
};