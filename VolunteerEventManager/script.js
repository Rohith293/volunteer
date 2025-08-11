
// Persistent event storage

// --- Auth & Session Management ---
function getUsers() {
    return JSON.parse(localStorage.getItem('vem_users') || '[]');
}
function saveUsers(users) {
    localStorage.setItem('vem_users', JSON.stringify(users));
}
function setSession(user) {
    localStorage.setItem('vem_session', JSON.stringify(user));
}
function getSession() {
    return JSON.parse(localStorage.getItem('vem_session') || 'null');
}
function clearSession() {
    localStorage.removeItem('vem_session');
}

function showSection(id) {
    document.getElementById('auth-section').style.display = id === 'auth-section' ? '' : 'none';
    document.getElementById('event-scheduler').style.display = id === 'event-scheduler' ? '' : 'none';
    document.getElementById('notifications').style.display = id === 'notifications' ? '' : 'none';
}
function updateNav() {
    const session = getSession();
    document.getElementById('navEvents').style.display = session ? '' : 'none';
    document.getElementById('navNotifications').style.display = session ? '' : 'none';
    document.getElementById('navLogout').style.display = session ? '' : 'none';
}

function showAuthLanding() {
    document.getElementById('auth-landing').style.display = '';
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('signupForm').style.display = 'none';
}
function showLoginForm() {
    document.getElementById('auth-landing').style.display = 'none';
    document.getElementById('loginForm').style.display = '';
    document.getElementById('signupForm').style.display = 'none';
}
function showSignupForm() {
    document.getElementById('auth-landing').style.display = 'none';
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('signupForm').style.display = '';
}

document.getElementById('showLogin').onclick = showLoginForm;
document.getElementById('showSignup').onclick = showSignupForm;
document.getElementById('loginBack').onclick = showAuthLanding;
document.getElementById('signupBack').onclick = showAuthLanding;

document.getElementById('signupForm').onsubmit = function(e) {
    e.preventDefault();
    const role = document.getElementById('signupRole').value;
    const username = document.getElementById('signupUsername').value.trim();
    const password = document.getElementById('signupPassword').value;
    if (!role || !username || !password) return;
    let users = getUsers();
    if (users.find(u => u.username === username && u.role === role)) {
        showNotification('User already exists!');
        return;
    }
    users.push({ role, username, password });
    saveUsers(users);
    showNotification('Signup successful! Please login.');
    showLoginForm();
};

document.getElementById('loginForm').onsubmit = function(e) {
    e.preventDefault();
    const role = document.getElementById('loginRole').value;
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    let users = getUsers();
    const user = users.find(u => u.username === username && u.password === password && u.role === role);
    if (!user) {
        showNotification('Invalid credentials!');
        return;
    }
    setSession({ role, username });
    showNotification('Login successful!');
    if (role === 'volunteer') {
        window.location.href = 'volunteer.html';
    } else if (role === 'manager') {
        window.location.href = 'manager.html';
    }
};

document.getElementById('navLogout').onclick = function() {
    clearSession();
    showSection('auth-section');
    updateNav();
    showAuthLanding();
};

document.getElementById('navEvents').onclick = function() {
    showSection('event-scheduler');
};
document.getElementById('navNotifications').onclick = function() {
    showSection('notifications');
};

// --- Event Management (only if logged in) ---
let events = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
let editingIndex = null;
let sortAsc = true;

function saveEvents() {
    localStorage.setItem('volunteerEvents', JSON.stringify(events));
}

function renderEvents(filter = '', sort = false) {
    if (!getSession()) return;
    let filtered = events.filter(event => event.name.toLowerCase().includes(filter.toLowerCase()));
    if (sort) {
        filtered = filtered.slice().sort((a, b) => sortAsc ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
    }
    const eventList = document.getElementById('eventList');
    eventList.innerHTML = '';
    filtered.forEach((event, idx) => {
        // Find the real index in the original events array
        const realIdx = events.findIndex(e => e.name === event.name && e.date === event.date);
        const li = document.createElement('li');
        li.innerHTML = `<span>${event.name} - ${event.date}</span>`;
        const editBtn = document.createElement('button');
        editBtn.textContent = 'Edit';
        editBtn.className = 'edit-btn';
        editBtn.setAttribute('aria-label', `Edit event ${event.name}`);
        editBtn.onclick = () => startEditEvent(realIdx);
        li.appendChild(editBtn);
        const delBtn = document.createElement('button');
        delBtn.textContent = 'Delete';
        delBtn.className = 'delete-btn';
        delBtn.setAttribute('aria-label', `Delete event ${event.name}`);
        delBtn.onclick = () => deleteEvent(realIdx);
        li.appendChild(delBtn);
        eventList.appendChild(li);
    });
}

function addEvent(name, date) {
    events.push({ name, date });
    saveEvents();
    renderEvents(document.getElementById('searchInput').value, true);
}

function deleteEvent(idx) {
    const removed = events.splice(idx, 1)[0];
    saveEvents();
    renderEvents(document.getElementById('searchInput').value, true);
    showNotification(`Event "${removed.name}" deleted.`);
    resetForm();
}

function startEditEvent(idx) {
    editingIndex = idx;
    const event = events[idx];
    document.getElementById('eventName').value = event.name;
    document.getElementById('eventDate').value = event.date;
    document.getElementById('addEventBtn').style.display = 'none';
    document.getElementById('updateEventBtn').style.display = '';
    document.getElementById('cancelEditBtn').style.display = '';
}

function updateEvent() {
    const name = document.getElementById('eventName').value.trim();
    const date = document.getElementById('eventDate').value;
    if (editingIndex !== null && name && date) {
        events[editingIndex] = { name, date };
        saveEvents();
        renderEvents(document.getElementById('searchInput').value, true);
        showNotification(`Event updated to "${name}" on ${date}`);
        resetForm();
    }
}

function resetForm() {
    document.getElementById('eventForm').reset();
    editingIndex = null;
    document.getElementById('addEventBtn').style.display = '';
    document.getElementById('updateEventBtn').style.display = 'none';
    document.getElementById('cancelEditBtn').style.display = 'none';
}

function showNotification(message) {
    const area = document.getElementById('notificationArea');
    const note = document.createElement('div');
    note.textContent = message;
    note.className = 'notification';
    area.appendChild(note);
    setTimeout(() => { if (area.contains(note)) area.removeChild(note); }, 4000);
}

if (document.getElementById('eventForm')) {
    document.getElementById('eventForm').addEventListener('submit', function(e) {
        e.preventDefault();
        if (editingIndex === null) {
            const name = document.getElementById('eventName').value.trim();
            const date = document.getElementById('eventDate').value;
            if (name && date) {
                addEvent(name, date);
                showNotification(`Event "${name}" scheduled for ${date}`);
                this.reset();
            }
        }
    });
}

if (document.getElementById('updateEventBtn'))
    document.getElementById('updateEventBtn').addEventListener('click', updateEvent);
if (document.getElementById('cancelEditBtn'))
    document.getElementById('cancelEditBtn').addEventListener('click', resetForm);

if (document.getElementById('searchInput'))
    document.getElementById('searchInput').addEventListener('input', function() {
        renderEvents(this.value, true);
    });

if (document.getElementById('sortBtn'))
    document.getElementById('sortBtn').addEventListener('click', function() {
        sortAsc = !sortAsc;
        renderEvents(document.getElementById('searchInput').value, true);
        this.textContent = sortAsc ? 'Sort by Date' : 'Sort by Date (Desc)';
    });

// On load, check session
window.onload = function() {
    if (getSession()) {
        showSection('event-scheduler');
        updateNav();
        renderEvents('', true);
    } else {
        showSection('auth-section');
        updateNav();
        showAuthLanding();
    }
};
