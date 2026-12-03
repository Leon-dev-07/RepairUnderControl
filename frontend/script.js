// ==========================================
// КОНФИГ
// ==========================================
const API = '/api';
let TOKEN = localStorage.getItem('rc_token') || null;
let USER_EMAIL = localStorage.getItem('rc_email') || null;

// Демо-режим
const demoData = {
    objects: [{ id: 'demo-1', isDemo: true, name: 'Демо-квартира (Пример)', address: 'ул. Примерная, д. 1', description: 'Посмотрите, как работает приложение' }],
    rooms: [{ id: 'demo-r1', object_id: 'demo-1', name: 'Демо-Кухня', area: 15 }],
    executors: [{ id: 'demo-e1', object_id: 'demo-1', name: 'Мастер Иван', contact: '+7 999 111-22-33', specialization: 'Сантехник' }],
    tasks: [{ id: 'demo-t1', room_id: 'demo-r1', executor_id: 'demo-e1', name: 'Пример задачи: Поклеить обои', description: 'Для сохранения нужна регистрация', due_date: '2026-12-01', is_done: 0 }],
    materials: [{ id: 'demo-m1', room_id: 'demo-r1', name: 'Обои (пример)', quantity: 5, unit: 'рул', price: 2000 }],
    expenses: [{ id: 'demo-ex1', room_id: 'demo-r1', amount: 10000, date: '2026-10-01', category: 'Демо-расход' }],
    photos: []
};

let state = {
    isAuth: !!TOKEN,
    userEmail: USER_EMAIL,
    authMode: 'login',
    screen: 'auth',
    currentObjectId: null,
    currentRoomId: null,
    currentTab: 'tasks',
    currentObjectTab: 'rooms',
    modal: { type: null, editId: null },
    cache: { objects: [], rooms: [], executors: [], tasks: [], materials: [], expenses: [], photos: [] }
};

// ==========================================
// HTTP-ОБЕРТКА
// ==========================================
async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (TOKEN) headers['Authorization'] = `Bearer ${TOKEN}`;

    const res = await fetch(API + path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
}

// ==========================================
// УТИЛИТЫ
// ==========================================
function showToast(message) {
    const toast = document.getElementById('toast');
    toast.innerText = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}
function formatDate(dateStr) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('ru-RU');
}

// ==========================================
// АВТОРИЗАЦИЯ
// ==========================================
function toggleAuthMode(e) {
    e.preventDefault();
    state.authMode = state.authMode === 'login' ? 'register' : 'login';
    const btn = document.getElementById('btn-auth-submit');
    const toggleText = document.getElementById('auth-toggle-text');
    const toggleLink = document.getElementById('auth-toggle-link');
    if (state.authMode === 'register') {
        btn.innerText = 'Зарегистрироваться';
        toggleText.innerText = 'Уже есть аккаунт?';
        toggleLink.innerText = 'Войти';
    } else {
        btn.innerText = 'Войти';
        toggleText.innerText = 'Нет аккаунта?';
        toggleLink.innerText = 'Зарегистрироваться';
    }
}

async function handleAuth() {
    const email = document.getElementById('auth-email').value.trim().toLowerCase();
    const pass = document.getElementById('auth-pass').value;
    if (!email || !pass) return showToast('Заполните email и пароль');
    
    // Улучшенная валидация email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) return showToast('Введите корректный email (например, user@mail.ru)');

    try {
        const endpoint = state.authMode === 'register' ? '/auth/register' : '/auth/login';
        const data = await api(endpoint, { method: 'POST', body: JSON.stringify({ email, password: pass }) });
        TOKEN = data.token;
        USER_EMAIL = data.email;
        localStorage.setItem('rc_token', TOKEN);
        localStorage.setItem('rc_email', USER_EMAIL);
        state.isAuth = true;
        state.userEmail = USER_EMAIL;
        document.getElementById('header-user').innerText = USER_EMAIL;
        document.getElementById('header-user').style.background = 'var(--camel)';
        document.getElementById('auth-email').value = '';
        document.getElementById('auth-pass').value = '';
        changeScreen('home');
        await renderHome();
        showToast(state.authMode === 'register' ? 'Регистрация успешна!' : 'Добро пожаловать!');
    } catch (e) {
        showToast(e.message);
    }
}

function loginGuest() {
    TOKEN = null;
    USER_EMAIL = null;
    localStorage.removeItem('rc_token');
    localStorage.removeItem('rc_email');
    state.isAuth = false;
    state.userEmail = null;
    document.getElementById('header-user').innerText = 'Гость (Демо)';
    document.getElementById('header-user').style.background = 'var(--cocoa)';
    changeScreen('home');
    renderHome();
}

function logout() {
    if (confirm('Выйти?')) {
        TOKEN = null;
        USER_EMAIL = null;
        state.isAuth = false;
        state.userEmail = null;
        state.currentObjectId = null;
        state.currentRoomId = null;
        localStorage.removeItem('rc_token');
        localStorage.removeItem('rc_email');
        changeScreen('auth');
    }
}

async function deleteAccount() {
    if (!state.isAuth) return showToast('Только для авторизованных');
    if (!confirm('Вы уверены? Все объекты, задачи, материалы и фото будут безвозвратно удалены.')) return;
    if (!confirm('Это последнее предупреждение. Точно удалить аккаунт?')) return;

    try {
        await api('/auth/me', { method: 'DELETE' });
        TOKEN = null;
        USER_EMAIL = null;
        state.isAuth = false;
        state.userEmail = null;
        state.currentObjectId = null;
        state.currentRoomId = null;
        localStorage.removeItem('rc_token');
        localStorage.removeItem('rc_email');
        changeScreen('auth');
        showToast('Аккаунт удалён');
    } catch (e) {
        showToast(e.message);
    }
}

// ==========================================
// НАВИГАЦИЯ
// ==========================================
function changeScreen(screenName) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(`screen-${screenName}`).classList.add('active');
    const header = document.getElementById('app-header');
    const backBtn = document.getElementById('btn-back');
    const logoutBtn = document.getElementById('btn-logout');
    const deleteAccBtn = document.getElementById('btn-delete-account');

    if (screenName === 'auth') {
        header.classList.add('hidden');
    } else {
        header.classList.remove('hidden');
        backBtn.classList.toggle('hidden', screenName === 'home');
        logoutBtn.classList.toggle('hidden', screenName !== 'home');
        if (deleteAccBtn) deleteAccBtn.classList.toggle('hidden', screenName !== 'home' || !state.isAuth);
        if (screenName === 'home') document.getElementById('header-title').innerText = 'Мои объекты';
    }
    state.screen = screenName;
}

function goBack() {
    if (state.screen === 'room') navigateToObject(state.currentObjectId);
    else if (state.screen === 'object') changeScreen('home');
}

async function navigateToObject(objId) {
    state.currentObjectId = objId;
    const obj = state.isAuth
        ? state.cache.objects.find(o => String(o.id) === String(objId))
        : demoData.objects.find(o => String(o.id) === String(objId));
    if (obj) document.getElementById('header-title').innerText = obj.name;
    state.currentObjectTab = 'rooms';
    switchObjectTab('rooms');
    changeScreen('object');
    await renderObject();
}

async function navigateToRoom(roomId) {
    state.currentRoomId = roomId;
    const room = state.isAuth
        ? state.cache.rooms.find(r => String(r.id) === String(roomId))
        : demoData.rooms.find(r => String(r.id) === String(roomId));
    if (room) document.getElementById('header-title').innerText = room.name;
    state.currentTab = 'tasks';
    document.querySelectorAll('#screen-room .tab').forEach((t, i) => t.classList.toggle('active', i === 0));
    changeScreen('room');
    await renderRoom();
}

function switchObjectTab(tab) {
    state.currentObjectTab = tab;
    document.getElementById('tab-btn-rooms').classList.toggle('active', tab === 'rooms');
    document.getElementById('tab-btn-executors').classList.toggle('active', tab === 'executors');
    document.getElementById('object-tab-rooms').style.display = tab === 'rooms' ? 'flex' : 'none';
    document.getElementById('object-tab-executors').style.display = tab === 'executors' ? 'flex' : 'none';
    if (tab === 'rooms') renderObject();
    else renderExecutors();
}

async function switchTab(tab, event) {
    state.currentTab = tab;
    document.querySelectorAll('#screen-room .tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');
    await renderRoom();
}

// ==========================================
// РЕНДЕРИНГ
// ==========================================
async function renderHome() {
    const list = document.getElementById('objects-list');
    let objects;
    try {
        objects = state.isAuth ? await api('/objects') : demoData.objects;
        state.cache.objects = objects;
    } catch (e) {
        showToast(e.message);
        objects = [];
    }

    let html = '';
    if (!objects.length) html = `<div class="empty-state">Объектов пока нет</div>`;
    objects.forEach(obj => {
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

async function renderObject() {
    const list = document.getElementById('rooms-list');
    try {
        const [rooms, allTasks] = state.isAuth
            ? await Promise.all([api(`/rooms/object/${state.currentObjectId}`), Promise.resolve([])])
            : [demoData.rooms.filter(r => String(r.object_id) === String(state.currentObjectId)), demoData.tasks];
        state.cache.rooms = rooms;

        let totalTasks = 0, doneTasks = 0;
        let html = '';
        for (const room of rooms) {
            const tasks = state.isAuth ? await api(`/tasks/room/${room.id}`) : allTasks.filter(t => String(t.room_id) === String(room.id));
            const done = tasks.filter(t => t.is_done).length;
            totalTasks += tasks.length;
            doneTasks += done;
            const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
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
        }
        if (!rooms.length) html = `<div class="empty-state">Помещений пока нет</div>`;
        const objProgress = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
        const header = `
            <div style="margin-bottom:16px;background:var(--white);padding:12px;border-radius:8px;border:1px solid var(--khaki);">
                <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:bold;color:var(--espresso);margin-bottom:8px;">
                    <span>Общий прогресс объекта</span><span>${objProgress}%</span>
                </div>
                <div class="progress-bar"><div class="progress-fill" style="width:${objProgress}%"></div></div>
            </div>`;
        list.innerHTML = header + html;
    } catch (e) {
        showToast(e.message);
    }
}

async function renderExecutors() {
    const list = document.getElementById('executors-list');
    try {
        const executors = state.isAuth
            ? await api(`/executors/object/${state.currentObjectId}`)
            : demoData.executors.filter(e => String(e.object_id) === String(state.currentObjectId));
        state.cache.executors = executors;
        let html = '';
        if (!executors.length) html = `<div class="empty-state">Исполнителей пока нет</div>`;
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
    } catch (e) {
        showToast(e.message);
    }
}

async function renderRoom() {
    const container = document.getElementById('room-content');
    try {
        let html = '';
        if (state.currentTab === 'tasks') {
            const tasks = state.isAuth
                ? await api(`/tasks/room/${state.currentRoomId}`)
                : demoData.tasks.filter(t => String(t.room_id) === String(state.currentRoomId));
            state.cache.tasks = tasks;
            const executors = state.isAuth ? (await api(`/executors/object/${state.currentObjectId}`)) : demoData.executors;
            if (!tasks.length) html += `<div class="empty-state">Задач нет</div>`;
            tasks.forEach(task => {
                const exec = executors.find(e => String(e.id) === String(task.executor_id));
                html += `
                    <div class="task-item ${task.is_done ? 'done' : ''}">
                        <input type="checkbox" ${task.is_done ? 'checked' : ''} onchange="toggleTask('${task.id}')">
                        <div class="task-name">
                            <b>${task.name}</b><br>
                            <small style="color:var(--camel);">${task.description || ''} ${task.due_date ? '| До: ' + formatDate(task.due_date) : ''}</small><br>
                            <small>👤 ${exec ? exec.name : 'Не назначен'}</small>
                        </div>
                        <div class="card-actions">
                            <button class="action-btn" onclick="openModal('task', '${task.id}')">✎</button>
                            <button class="action-btn delete" onclick="deleteItem('tasks', '${task.id}')">✕</button>
                        </div>
                    </div>
                `;
            });
            html += `<div class="mt-auto"><button class="btn btn-outline" onclick="openModal('task')">+ Добавить задачу</button></div>`;
        } else if (state.currentTab === 'materials') {
            const materials = state.isAuth
                ? await api(`/materials/room/${state.currentRoomId}`)
                : demoData.materials.filter(m => String(m.room_id) === String(state.currentRoomId));
            state.cache.materials = materials;
            if (!materials.length) html += `<div class="empty-state">Материалов нет</div>`;
            else {
                materials.forEach(m => {
                    html += `
                        <div class="list-row">
                            <div class="list-row-info">
                                <b>${m.name}</b>
                                <small>Остаток: <span style="color:${m.quantity <= 0 ? 'var(--danger)' : 'var(--cocoa)'}">${m.quantity} ${m.unit}</span></small>
                            </div>
                            <div style="display:flex;align-items:center;gap:12px;">
                                <b>${m.quantity * m.price} ₽</b>
                                <div class="card-actions">
                                    <button class="action-btn" onclick="openModal('material', '${m.id}')">✎</button>
                                    <button class="action-btn delete" onclick="deleteItem('materials', '${m.id}')">✕</button>
                                </div>
                            </div>
                        </div>`;
                });
            }
            html += `<div class="mt-auto"><button class="btn btn-outline" onclick="openModal('material')">+ Добавить материал</button></div>`;
        } else if (state.currentTab === 'expenses') {
            const expenses = state.isAuth
                ? await api(`/expenses/room/${state.currentRoomId}`)
                : demoData.expenses.filter(e => String(e.room_id) === String(state.currentRoomId));
            
            const moneyExpenses = expenses.filter(e => !e.category.startsWith('Списание:'));
            const total = moneyExpenses.reduce((s, e) => s + Number(e.amount), 0);
            const categories = {};
            moneyExpenses.forEach(e => { categories[e.category] = (categories[e.category] || 0) + Number(e.amount); });
            
            html += `<div style="background:var(--white);padding:16px;border-radius:12px;border:1px solid var(--khaki);margin-bottom:16px;">
                <div style="font-weight:bold;color:var(--espresso);font-size:16px;margin-bottom:8px;">Потрачено денег: ${total} ₽</div>
                ${Object.entries(categories).map(([c, s]) => `<div style="display:flex;justify-content:space-between;font-size:13px;"><span>${c}:</span><b>${s} ₽</b></div>`).join('')}
            </div>`;
            
            if (!expenses.length) html += `<div class="empty-state">Расходов нет</div>`;
            else expenses.forEach(e => {
                const isSpend = e.category.startsWith('Списание:');
                html += `
                    <div class="list-row">
                        <div class="list-row-info">
                            <b>${isSpend ? '📦' : '💵'} ${e.category}</b>
                            <small>${formatDate(e.date)}</small>
                        </div>
                        <div style="display:flex;align-items:center;gap:12px;">
                            <b>${isSpend ? '' : e.amount }</b>
                            <div class="card-actions">
                                <button class="action-btn delete" onclick="deleteItem('expenses', '${e.id}')">✕</button>
                            </div>
                        </div>
                    </div>`;
            });
            html += `<div class="mt-auto">
                <button class="btn btn-outline" onclick="openModal('expense')">+ Добавить расход</button>
                <button class="btn btn-outline" style="margin-top:8px;border-color:var(--camel);color:var(--camel);" onclick="openModal('material_expense')">- Списать материал</button>
            </div>`;
        } else if (state.currentTab === 'photos') {
            const photos = state.isAuth ? await api(`/photos/room/${state.currentRoomId}`) : [];
            if (photos.length) {
                // Увеличиваем gap, чтобы карточки не слипались
                html += `<div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(200px, 1fr));gap:16px;margin-bottom:16px;">`;
                
                photos.forEach(p => {
                    html += `
                    <div style="background:var(--white); border-radius:12px; border:1px solid var(--khaki); overflow:hidden; display:flex; flex-direction:column; box-shadow: 0 2px 5px rgba(0,0,0,0.05);">
                        
                        <!-- Зона с фотографией (фиксированная высота, чтобы все карточки были ровными) -->
                        <div style="height: 200px; width: 100%; background: #f0f0f0; display:flex; align-items:center; justify-content:center; padding: 8px;">
                            <img src="${p.file_path}" style="width:100%; height:100%; object-fit:contain;" alt="Фото">
                        </div>
                        
                        <!-- Подвал с кнопкой -->
                        <div style="padding: 8px 12px; border-top: 1px solid var(--khaki); display:flex; justify-content:space-between; align-items:center; background: var(--linen);">
                            <span style="font-size: 12px; color: var(--camel);">${formatDate(p.created_at) || 'Фото'}</span>
                            <button class="action-btn delete" style="padding: 4px 12px; font-size: 12px; font-weight:bold;" onclick="deleteItem('photos', '${p.id}')">Удалить</button>
                        </div>
                        
                    </div>`;
                });
                html += `</div>`;
            } else {
                html += `<div class="empty-state">Фотографий пока нет</div>`;
            }
            html += `<div class="mt-auto"><button class="btn btn-outline" onclick="openModal('photo')">+ Прикрепить фото</button></div>`;
        }
        container.innerHTML = html;
    } catch (e) {
        showToast(e.message);
    }
}

// ==========================================
// МОДАЛЬНЫЕ ОКНА
// ==========================================
async function openModal(type, editId = null) {
    if (!state.isAuth) return showToast('В демо-режиме редактирование недоступно');

    state.modal = { type, editId };
    const overlay = document.getElementById('modal-overlay');
    const title = document.getElementById('modal-title');
    const fields = document.getElementById('modal-fields');
    const actions = document.getElementById('modal-actions');
    actions.style.display = 'flex';

    let item = null;
    if (editId) {
        const map = { object: 'objects', room: 'rooms', executor: 'executors', task: 'tasks', material: 'materials', expense: 'expenses' };
        const collection = map[type];
        if (collection) item = state.cache[collection]?.find(i => String(i.id) === String(editId));
    }

    let html = '';
    if (type === 'object') {
        title.innerText = editId ? 'Редактировать объект' : 'Новый объект';
        html = `
            <div class="form-group"><label>Название *</label><input type="text" id="f-name" value="${item?.name || ''}" required></div>
            <div class="form-group"><label>Адрес</label><input type="text" id="f-address" value="${item?.address || ''}"></div>
            <div class="form-group"><label>Описание</label><textarea id="f-desc" rows="2">${item?.description || ''}</textarea></div>`;
    } else if (type === 'room') {
        title.innerText = editId ? 'Редактировать помещение' : 'Новое помещение';
        html = `
            <div class="form-group"><label>Название *</label><input type="text" id="f-name" value="${item?.name || ''}" required></div>
            <div class="form-group"><label>Площадь (м²)</label><input type="number" step="0.1" id="f-area" value="${item?.area || ''}"></div>`;
    } else if (type === 'executor') {
        title.innerText = editId ? 'Редактировать исполнителя' : 'Новый исполнитель';
        html = `
            <div class="form-group"><label>Имя *</label><input type="text" id="f-name" value="${item?.name || ''}" required></div>
            <div class="form-group"><label>Контакты</label><input type="text" id="f-contact" value="${item?.contact || ''}"></div>
            <div class="form-group"><label>Специализация</label><input type="text" id="f-spec" value="${item?.specialization || ''}"></div>`;
    } else if (type === 'task') {
        title.innerText = editId ? 'Редактировать задачу' : 'Новая задача';
        
        // ПРИНУДИТЕЛЬНО загружаем исполнителей, если кэш пуст
        if (!state.cache.executors || state.cache.executors.length === 0) {
            try {
                state.cache.executors = await api(`/executors/object/${state.currentObjectId}`);
            } catch (e) {
                console.error('Не удалось загрузить исполнителей', e);
            }
        }
        
        const execs = state.cache.executors || [];
        const opts = execs.map(e => `<option value="${e.id}" ${item && String(item.executor_id) === String(e.id) ? 'selected' : ''}>${e.name}</option>`).join('');
        
        html = `
            <div class="form-group"><label>Название *</label><input type="text" id="f-name" value="${item?.name || ''}" required></div>
            <div class="form-group"><label>Описание</label><textarea id="f-desc" rows="2">${item?.description || ''}</textarea></div>
            <div class="form-group"><label>Срок (до)</label><input type="date" id="f-due" value="${item?.due_date ? item.due_date.split('T')[0] : ''}"></div>
            <div class="form-group"><label>Исполнитель</label><select id="f-executor"><option value="">-- Не назначен --</option>${opts}</select></div>`;
    } else if (type === 'material') {
        title.innerText = editId ? 'Редактировать материал' : 'Новый материал';
        html = `
            <div class="form-group"><label>Название *</label><input type="text" id="f-name" value="${item?.name || ''}" required></div>
            <div class="row">
                <div class="form-group" style="flex:1;"><label>Количество *</label><input type="number" step="0.1" id="f-qty" value="${item?.quantity || ''}" required></div>
                <div class="form-group" style="flex:1;"><label>Ед. изм. *</label><input type="text" id="f-unit" value="${item?.unit || ''}" required></div>
            </div>
            <div class="form-group"><label>Цена за ед. (₽) *</label><input type="number" id="f-price" value="${item?.price || ''}" required></div>`;
    } else if (type === 'expense') {
        title.innerText = editId ? 'Редактировать расход' : 'Новый расход';
        html = `
            <div class="form-group"><label>Сумма (₽) *</label><input type="number" id="f-amount" value="${item?.amount || ''}" required></div>
            <div class="form-group"><label>Дата *</label><input type="date" id="f-date" value="${item?.date || new Date().toISOString().split('T')[0]}" required></div>
            <div class="form-group"><label>Категория *</label><input type="text" id="f-category" value="${item?.category || ''}" required></div>`;
    } else if (type === 'material_expense') {
        title.innerText = 'Списание материала';
        const materials = state.cache.materials || [];
        if (!materials.length) {
            fields.innerHTML = `<div class="empty-state">Нет материалов для списания</div>`;
            actions.style.display = 'none';
            overlay.classList.add('active');
            return;
        }
        const options = materials.map(m => `<option value="${m.id}">${m.name} (остаток: ${m.quantity} ${m.unit})</option>`).join('');
        html = `
            <div class="form-group"><label>Материал *</label><select id="f-material-id" required>${options}</select></div>
            <div class="form-group"><label>Количество *</label><input type="number" step="0.1" id="f-mat-qty" required min="0.1"></div>`;
    } else if (type === 'photo') {
        title.innerText = 'Новое фото';
        html = `
            <div class="form-group"><label>Файл</label><input type="file" id="f-file" accept="image/*" required style="border:none;padding:0;"></div>
            <div class="form-group"><label>Комментарий</label><input type="text" id="f-comment"></div>`;
    }

    fields.innerHTML = html;
    overlay.classList.add('active');
}

function closeModal() {
    document.getElementById('modal-overlay').classList.remove('active');
}

// ==========================================
// СОХРАНЕНИЕ / УДАЛЕНИЕ
// ==========================================
async function saveData(e) {
    e.preventDefault();
    if (!state.isAuth) {
        closeModal();
        return showToast('В режиме гостя сохранение недоступно!');
    }

    const { type, editId } = state.modal;
    try {
        if (type === 'object') {
            const payload = {
                name: document.getElementById('f-name').value,
                address: document.getElementById('f-address').value,
                description: document.getElementById('f-desc').value
            };
            if (editId) await api(`/objects/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
            else await api('/objects', { method: 'POST', body: JSON.stringify(payload) });
            await renderHome();
        } else if (type === 'room') {
            const payload = {
                object_id: state.currentObjectId,
                name: document.getElementById('f-name').value,
                area: Number(document.getElementById('f-area').value) || null
            };
            if (editId) await api(`/rooms/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
            else await api('/rooms', { method: 'POST', body: JSON.stringify(payload) });
            await renderObject();
        } else if (type === 'executor') {
            const payload = {
                object_id: state.currentObjectId,
                name: document.getElementById('f-name').value,
                contact: document.getElementById('f-contact').value,
                specialization: document.getElementById('f-spec').value
            };
            if (editId) await api(`/executors/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
            else await api('/executors', { method: 'POST', body: JSON.stringify(payload) });
            await renderExecutors();
        } else if (type === 'task') {
            const executorVal = document.getElementById('f-executor').value;
            
            // Берем старую задачу из кэша, чтобы сохранить её статус is_done
            const oldTask = editId ? state.cache.tasks?.find(t => String(t.id) === String(editId)) : null;

            const payload = {
                room_id: state.currentRoomId,
                executor_id: executorVal ? Number(executorVal) : null,
                name: document.getElementById('f-name').value,
                description: document.getElementById('f-desc').value,
                due_date: document.getElementById('f-due').value || null,
                is_done: oldTask ? oldTask.is_done : false 
            };
            if (editId) await api(`/tasks/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
            else await api('/tasks', { method: 'POST', body: JSON.stringify(payload) });
            await renderRoom();
        } else if (type === 'material') {
            const payload = {
                room_id: state.currentRoomId,
                name: document.getElementById('f-name').value,
                quantity: Number(document.getElementById('f-qty').value),
                unit: document.getElementById('f-unit').value,
                price: Number(document.getElementById('f-price').value)
            };
            if (editId) await api(`/materials/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
            else await api('/materials', { method: 'POST', body: JSON.stringify(payload) });
            await renderRoom();
        } else if (type === 'expense') {
            const payload = {
                room_id: state.currentRoomId,
                amount: Number(document.getElementById('f-amount').value),
                date: document.getElementById('f-date').value,
                category: document.getElementById('f-category').value
            };
            if (editId) await api(`/expenses/${editId}`, { method: 'PUT', body: JSON.stringify(payload) });
            else await api('/expenses', { method: 'POST', body: JSON.stringify(payload) });
            await renderRoom();
        } else if (type === 'material_expense') {
            const material_id = Number(document.getElementById('f-material-id').value);
            const quantity = Number(document.getElementById('f-mat-qty').value);
            await api('/expenses/spend-material', {
                method: 'POST',
                body: JSON.stringify({ material_id, quantity })
            });
            state.cache.materials = await api(`/materials/room/${state.currentRoomId}`);
            await renderRoom();
        } else if (type === 'photo') {
            const fileInput = document.getElementById('f-file');
            const comment = document.getElementById('f-comment').value;
            if (!fileInput.files.length) return showToast('Выберите файл');
            const fd = new FormData();
            fd.append('file', fileInput.files[0]);
            fd.append('room_id', state.currentRoomId);
            fd.append('comment', comment);
            const headers = { Authorization: `Bearer ${TOKEN}` };
            const res = await fetch(API + '/photos', { method: 'POST', body: fd, headers });
            if (!res.ok) throw new Error('Ошибка загрузки');
            await renderRoom();
        }

        closeModal();
        showToast(editId ? 'Изменения сохранены' : 'Успешно добавлено');
    } catch (err) {
        showToast(err.message);
    }
}

async function deleteItem(collection, id) {
    if (!state.isAuth) return showToast('В демо-режиме удаление недоступно');
    if (!confirm('Вы уверены, что хотите удалить запись?')) return;

    try {
        if (collection === 'objects') { await api(`/objects/${id}`, { method: 'DELETE' }); await renderHome(); }
        else if (collection === 'rooms') { await api(`/rooms/${id}`, { method: 'DELETE' }); await renderObject(); }
        else if (collection === 'executors') { await api(`/executors/${id}`, { method: 'DELETE' }); await renderExecutors(); }
        else if (collection === 'tasks') { await api(`/tasks/${id}`, { method: 'DELETE' }); await renderRoom(); }
        else if (collection === 'materials') { await api(`/materials/${id}`, { method: 'DELETE' }); await renderRoom(); }
        else if (collection === 'expenses') { await api(`/expenses/${id}`, { method: 'DELETE' }); await renderRoom(); }
        else if (collection === 'photos') { await api(`/photos/${id}`, { method: 'DELETE' }); await renderRoom(); }
        showToast('Удалено');
    } catch (e) {
        showToast(e.message);
    }
}

async function toggleTask(id) {
    if (!state.isAuth) return showToast('В демо-режиме изменения не сохраняются');
    try {
        await api(`/tasks/${id}/toggle`, { method: 'PATCH' });
        await renderRoom();
    } catch (e) {
        showToast(e.message);
    }
}

// ==========================================
// СТАРТ
// ==========================================
window.onload = async function () {
    if (state.isAuth && TOKEN) {
        document.getElementById('header-user').innerText = state.userEmail;
        document.getElementById('header-user').style.background = 'var(--camel)';
        changeScreen('home');
        await renderHome();
    } else {
        changeScreen('auth');
    }
};