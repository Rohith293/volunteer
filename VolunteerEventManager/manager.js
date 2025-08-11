// Event Manager Dashboard JS
let events = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
let editingIndex = null;
let sortAsc = true;

function getSession() {
    return JSON.parse(localStorage.getItem('vem_session') || 'null');
}
function clearSession() {
    localStorage.removeItem('vem_session');
}
function saveEvents() {
    localStorage.setItem('volunteerEvents', JSON.stringify(events));
}
function showNotification(message) {
    const area = document.getElementById('notificationArea');
    const note = document.createElement('div');
    note.textContent = message;
    note.className = 'notification';
    area.appendChild(note);
    setTimeout(() => { if (area.contains(note)) area.removeChild(note); }, 4000);
}

window.onload = function() {
    const session = getSession();
    if (!session || session.role !== 'manager') {
        window.location.href = 'index.html';
        return;
    }
    renderEvents('', true);
    renderSummary();
    document.getElementById('navLogout').onclick = function() {
        clearSession();
        window.location.href = 'index.html';
    };
    document.getElementById('exportBtn').onclick = exportCSV;
    document.getElementById('bulkDeleteBtn').onclick = bulkDeleteEvents;
    document.getElementById('filterStartDate').onchange = filterEvents;
    document.getElementById('filterEndDate').onchange = filterEvents;
    document.getElementById('volunteerSearchInput').oninput = filterEvents;
};

function renderEvents(filter = '', sort = false) {
    let filtered = events;
    // Name filter
    if (document.getElementById('searchInput')) {
        const nameFilter = document.getElementById('searchInput').value.toLowerCase();
        filtered = filtered.filter(event => event.name.toLowerCase().includes(nameFilter));
    }
    // Volunteer filter
    if (document.getElementById('volunteerSearchInput')) {
        const vFilter = document.getElementById('volunteerSearchInput').value.toLowerCase();
        if (vFilter)
            filtered = filtered.filter(event => (event.volunteers||[]).some(v => v.toLowerCase().includes(vFilter)));
    }
    // Date range filter
    const startDate = document.getElementById('filterStartDate')?.value;
    const endDate = document.getElementById('filterEndDate')?.value;
    if (startDate)
        filtered = filtered.filter(event => event.date >= startDate);
    if (endDate)
        filtered = filtered.filter(event => event.date <= endDate);
    if (sort) {
        filtered = filtered.slice().sort((a, b) => sortAsc ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
    }
    const eventList = document.getElementById('eventList');
    eventList.innerHTML = '';
    filtered.forEach((event, idx) => {
        if (!event.volunteers) event.volunteers = [];
        if (!event.messages) event.messages = [];
        if (!event.status) event.status = 'active';
        const realIdx = events.findIndex(e => e.name === event.name && e.date === event.date);
        const li = document.createElement('li');
        li.innerHTML = `<span>${event.name} - ${event.date} <span style='font-size:0.9em;color:${event.status==='archived'?'#b71c1c':'#388e3c'};'>[${event.status}]</span>`;
        // Show registered volunteers
        const vList = document.createElement('div');
        vList.style.fontSize = '0.95em';
        vList.style.marginTop = '0.3em';
        vList.style.color = '#1976d2';
        vList.textContent = event.volunteers.length > 0 ? `Volunteers: ${event.volunteers.join(', ')}` : 'No volunteers yet.';
        li.appendChild(vList);
        // Message button
        const msgBtn = document.createElement('button');
        msgBtn.textContent = 'Messages';
        msgBtn.className = 'edit-btn';
        msgBtn.style.marginLeft = '0.5rem';
        msgBtn.onclick = function() {
            openMessageModal(event, realIdx);
        };
        li.appendChild(msgBtn);
        // Archive/Activate button
        const statusBtn = document.createElement('button');
        statusBtn.textContent = event.status === 'archived' ? 'Activate' : 'Archive';
        statusBtn.className = 'edit-btn';
        statusBtn.onclick = function() {
            events[realIdx].status = event.status === 'archived' ? 'active' : 'archived';
            saveEvents();
            renderEvents('', true);
            renderSummary();
        };
        li.appendChild(statusBtn);
        const editBtn = document.createElement('button');
        editBtn.textContent = 'Edit';
        editBtn.className = 'edit-btn';
        editBtn.onclick = () => startEditEvent(realIdx);
        li.appendChild(editBtn);
        const delBtn = document.createElement('button');
        delBtn.textContent = 'Delete';
        delBtn.className = 'delete-btn';
        delBtn.onclick = () => deleteEvent(realIdx);
        li.appendChild(delBtn);
        // Checkbox for bulk delete
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'bulk-delete-cb';
        cb.dataset.idx = realIdx;
        li.insertBefore(cb, li.firstChild);
        eventList.appendChild(li);
    });
    renderSummary();
}

function renderSummary() {
    const summary = document.getElementById('dashboardSummary');
    if (!summary) return;
    const totalEvents = events.length;
    const totalVolunteers = new Set(events.flatMap(e => e.volunteers || [])).size;
    const activeEvents = events.filter(e => e.status !== 'archived').length;
    const archivedEvents = events.filter(e => e.status === 'archived').length;
    summary.innerHTML = `<b>Total Events:</b> ${totalEvents} | <b>Active:</b> ${activeEvents} | <b>Archived:</b> ${archivedEvents} | <b>Total Volunteers:</b> ${totalVolunteers}`;
}

function filterEvents() {
    renderEvents('', true);
}

function exportCSV() {
    let csv = 'Event Name,Date,Status,Volunteers\n';
    events.forEach(e => {
        csv += `"${e.name}",${e.date},${e.status||'active'},"${(e.volunteers||[]).join('; ')}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'events.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function bulkDeleteEvents() {
    const cbs = document.querySelectorAll('.bulk-delete-cb:checked');
    if (cbs.length === 0) {
        showNotification('No events selected for deletion.');
        return;
    }
    if (!confirm('Are you sure you want to delete selected events?')) return;
    const idxs = Array.from(cbs).map(cb => parseInt(cb.dataset.idx));
    events = events.filter((_, i) => !idxs.includes(i));
    saveEvents();
    renderEvents('', true);
    showNotification('Selected events deleted.');
}
// Messaging modal logic
function openMessageModal(event, idx) {
    const modal = document.getElementById('messageModal');
    document.getElementById('modalEventName').textContent = `${event.name} - ${event.date}`;
    renderMessages(event, idx);
    modal.style.display = 'flex';
    document.getElementById('replyText').value = '';
    document.getElementById('sendReplyBtn').onclick = function() {
        const reply = document.getElementById('replyText').value.trim();
        if (!reply) return;
        let eventsArr = JSON.parse(localStorage.getItem('volunteerEvents') || '[]');
        if (!eventsArr[idx].messages) eventsArr[idx].messages = [];
        // Reply to the last message without a reply
        for (let i = eventsArr[idx].messages.length - 1; i >= 0; i--) {
            if (!eventsArr[idx].messages[i].reply) {
                eventsArr[idx].messages[i].reply = { from: 'manager', text: reply, time: new Date().toLocaleString() };
                break;
            }
        }
        localStorage.setItem('volunteerEvents', JSON.stringify(eventsArr));
        renderMessages(eventsArr[idx], idx);
        document.getElementById('replyText').value = '';
    };
    document.getElementById('closeModal').onclick = function() {
        modal.style.display = 'none';
    };
    window.onclick = function(event) {
        if (event.target === modal) modal.style.display = 'none';
    };
}

function renderMessages(event, idx) {
    const area = document.getElementById('messagesArea');
    area.innerHTML = '';
    if (!event.messages || event.messages.length === 0) {
        area.innerHTML = '<div>No messages yet.</div>';
        return;
    }
    event.messages.forEach(msg => {
        const msgDiv = document.createElement('div');
        msgDiv.className = 'message';
        msgDiv.innerHTML = `<b>${msg.from}:</b> ${msg.text}<br><span style='font-size:0.85em;color:#888;'>${msg.time}</span>`;
        area.appendChild(msgDiv);
        if (msg.reply) {
            const replyDiv = document.createElement('div');
            replyDiv.className = 'message reply';
            replyDiv.innerHTML = `<b>Manager:</b> ${msg.reply.text}<br><span style='font-size:0.85em;color:#888;'>${msg.reply.time}</span>`;
            area.appendChild(replyDiv);
        }
    });
}

function addEvent(name, date) {
    events.push({ name, date, volunteers: [] });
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
        // Preserve volunteers and messages
        let volunteers = events[editingIndex].volunteers || [];
        let messages = events[editingIndex].messages || [];
        events[editingIndex] = { name, date, volunteers, messages };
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
