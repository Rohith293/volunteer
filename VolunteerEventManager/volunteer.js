// Helper to track seen replies
function getSeenReplies() {
    return JSON.parse(localStorage.getItem('vem_seenReplies') || '{}');
}
function setSeenReplies(obj) {
    localStorage.setItem('vem_seenReplies', JSON.stringify(obj));
}

function checkForNewReplies() {
    let events = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
    const session = getSession();
    let seen = getSeenReplies();
    let newReplyFound = false;
    events.forEach(event => {
        if (!event.messages) return;
        event.messages.forEach((msg, i) => {
            if (msg.from === session.username && msg.reply) {
                const key = `${event.name}|${event.date}|${i}`;
                if (!seen[key]) {
                    newReplyFound = true;
                    seen[key] = true;
                }
            }
        });
    });
    setSeenReplies(seen);
    if (newReplyFound) showNotification('You have new replies from event manager!');
}

// Volunteer Dashboard JS
function getSession() {
    return JSON.parse(localStorage.getItem('vem_session') || 'null');
}
function clearSession() {
    localStorage.removeItem('vem_session');
}
function showNotification(message) {
    const area = document.getElementById('notificationArea');
    const note = document.createElement('div');
    note.textContent = message;
    note.className = 'notification';
    area.appendChild(note);
    setTimeout(() => { if (area.contains(note)) area.removeChild(note); }, 4000);
}

function getProfile() {
    const session = getSession();
    let users = JSON.parse(localStorage.getItem('vem_users') || '[]');
    return users.find(u => u.username === session.username && u.role === 'volunteer') || {};
}
function saveProfile(profile) {
    let users = JSON.parse(localStorage.getItem('vem_users') || '[]');
    users = users.map(u => (u.username === profile.username && u.role === 'volunteer') ? { ...u, ...profile } : u);
    localStorage.setItem('vem_users', JSON.stringify(users));
}

function showProfile() {
    document.getElementById('mainSection').style.display = 'none';
    document.getElementById('profileSection').style.display = '';
    const profile = getProfile();
    document.getElementById('profileUsername').value = profile.username || '';
    document.getElementById('profileName').value = profile.name || '';
    document.getElementById('profileEmail').value = profile.email || '';
}
function hideProfile() {
    document.getElementById('mainSection').style.display = '';
    document.getElementById('profileSection').style.display = 'none';
}

function renderSummary() {
    const summary = document.getElementById('volunteerSummary');
    if (!summary) return;
    let events = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
    const session = getSession();
    const myEvents = events.filter(e => (e.volunteers || []).includes(session.username));
    const upcoming = myEvents.filter(e => e.date >= new Date().toISOString().slice(0,10)).length;
    summary.innerHTML = `<b>Total Registered:</b> ${myEvents.length} | <b>Upcoming:</b> ${upcoming}`;
}

window.onload = function() {
    const session = getSession();
    if (!session || session.role !== 'volunteer') {
        window.location.href = 'index.html';
        return;
    }
    document.getElementById('volunteerName').textContent = session.username;
    renderEvents();
    renderMyEvents();
    renderSummary();
    checkForNewReplies();
    document.getElementById('navLogout').onclick = function() {
        clearSession();
        window.location.href = 'index.html';
    };
    document.getElementById('navProfile').onclick = function() {
        showProfile();
    };
    document.getElementById('profileCancel').onclick = function() {
        hideProfile();
        checkForNewReplies();
    };
    document.getElementById('profileForm').onsubmit = function(e) {
        e.preventDefault();
        const profile = {
            username: document.getElementById('profileUsername').value,
            name: document.getElementById('profileName').value,
            email: document.getElementById('profileEmail').value
        };
        saveProfile(profile);
        showNotification('Profile updated!');
        hideProfile();
        checkForNewReplies();
    };
    document.getElementById('downloadMyEventsBtn').onclick = downloadMyEventsCSV;
};


function renderEvents() {
    let events = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
    const session = getSession();
    const eventList = document.getElementById('eventList');
    eventList.innerHTML = '';
    if (events.length === 0) {
        eventList.innerHTML = '<li>No events available.</li>';
        return;
    }
    events.forEach((event, idx) => {
        if (!event.volunteers) event.volunteers = [];
        if (!event.messages) event.messages = [];
        if (!event.status) event.status = 'active';
        const li = document.createElement('li');
        li.innerHTML = `${event.name} - ${event.date} <span style='font-size:0.9em;color:${event.status==='archived'?'#b71c1c':'#388e3c'};'>[${event.status}]</span>`;
        const isRegistered = event.volunteers.includes(session.username);
        const btn = document.createElement('button');
        btn.textContent = isRegistered ? 'Unregister' : 'Register';
        btn.className = isRegistered ? 'delete-btn' : 'edit-btn';
        btn.onclick = function() {
            let eventsArr = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
            if (!eventsArr[idx].volunteers) eventsArr[idx].volunteers = [];
            if (isRegistered) {
                eventsArr[idx].volunteers = eventsArr[idx].volunteers.filter(v => v !== session.username);
                showNotification('Unregistered from event.');
            } else {
                eventsArr[idx].volunteers.push(session.username);
                showNotification('Registered for event!');
            }
            localStorage.setItem('volunteerEvents', JSON.stringify(eventsArr));
            renderEvents();
            renderMyEvents();
            renderSummary();
        };
        li.appendChild(btn);
        // Message button
        const msgBtn = document.createElement('button');
        msgBtn.textContent = 'Message';
        msgBtn.className = 'edit-btn';
        msgBtn.style.marginLeft = '0.5rem';
        msgBtn.onclick = function() {
            openMessageModal(event, idx);
        };
        li.appendChild(msgBtn);
        eventList.appendChild(li);
    });
}

function openMessageModal(event, idx) {
    const modal = document.getElementById('messageModal');
    document.getElementById('modalEventName').textContent = `${event.name} - ${event.date}`;
    modal.style.display = 'flex';
    document.getElementById('messageText').value = '';
    document.getElementById('sendMessageBtn').onclick = function() {
        const msg = document.getElementById('messageText').value.trim();
        if (!msg) return;
        let eventsArr = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
        if (!eventsArr[idx].messages) eventsArr[idx].messages = [];
        eventsArr[idx].messages.push({ from: getSession().username, text: msg, time: new Date().toLocaleString(), reply: null });
        localStorage.setItem('volunteerEvents', JSON.stringify(eventsArr));
        showNotification('Message sent to event manager!');
        modal.style.display = 'none';
    };
    document.getElementById('closeModal').onclick = function() {
        modal.style.display = 'none';
    };
    window.onclick = function(event) {
        if (event.target === modal) modal.style.display = 'none';
    };
}


function renderMyEvents() {
    let events = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
    const session = getSession();
    const myEvents = events.filter(e => (e.volunteers || []).includes(session.username));
    let myList = document.getElementById('myEventList');
    myList.innerHTML = '';
    if (myEvents.length === 0) {
        myList.innerHTML = '<li>No registered events.</li>';
        return;
    }
    myEvents.forEach((event, idx) => {
        if (!event.status) event.status = 'active';
        const li = document.createElement('li');
        li.innerHTML = `${event.name} - ${event.date} <span style='font-size:0.9em;color:${event.status==='archived'?'#b71c1c':'#388e3c'};'>[${event.status}]</span>`;
        // Cancel registration button
        const cancelBtn = document.createElement('button');
        cancelBtn.textContent = 'Cancel Registration';
        cancelBtn.className = 'cancel-reg-btn';
        cancelBtn.onclick = function() {
            let eventsArr = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
            const eventIdx = eventsArr.findIndex(e => e.name === event.name && e.date === event.date);
            if (eventIdx !== -1) {
                eventsArr[eventIdx].volunteers = (eventsArr[eventIdx].volunteers||[]).filter(v => v !== session.username);
                localStorage.setItem('volunteerEvents', JSON.stringify(eventsArr));
                showNotification('Registration cancelled.');
                renderEvents();
                renderMyEvents();
                renderSummary();
            }
        };
        li.appendChild(cancelBtn);
        // Manager contact (if available)
        const users = JSON.parse(localStorage.getItem('vem_users') || '[]');
        const manager = users.find(u => u.role === 'manager');
        if (manager && manager.email) {
            const contact = document.createElement('span');
            contact.style.marginLeft = '1.2rem';
            contact.style.fontSize = '0.95em';
            contact.style.color = '#1976d2';
            contact.innerHTML = `Manager: <a href="mailto:${manager.email}">${manager.email}</a>`;
            li.appendChild(contact);
        }
        myList.appendChild(li);
    });
}

function downloadMyEventsCSV() {
    let events = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
    const session = getSession();
    const myEvents = events.filter(e => (e.volunteers || []).includes(session.username));
    let csv = 'Event Name,Date,Status\n';
    myEvents.forEach(e => {
        csv += `"${e.name}",${e.date},${e.status||'active'}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my_events.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Render my events on load
window.onload = function() {
    const session = getSession();
    if (!session || session.role !== 'volunteer') {
        window.location.href = 'index.html';
        return;
    }
    document.getElementById('volunteerName').textContent = session.username;
    renderEvents();
    renderMyEvents();
    document.getElementById('navLogout').onclick = function() {
        clearSession();
        window.location.href = 'index.html';
    };
};
