/**
 * Admin Panel Logic
 * CRUD operations, simulation controls, real-time table.
 */

if (!isAdmin()) {
  window.location.href = '/login.html';
}

let allBuses = [];
let allRoutes = [];

// ========================
// DATA FETCHING
// ========================

async function fetchAllBuses() {
  try {
    const data = await fetchAPI('/api/buses');
    allBuses = data;
    renderBusTable();
    updateStats();
  } catch (err) {
    showToast('Failed to fetch buses: ' + err.message, 'error');
  }
}

// Route fetching removed

// ========================
// STATS
// ========================

function updateStats() {
  document.getElementById('stat-total').textContent = allBuses.length;

  fetchAPI('/api/tracking/board').then(boardData => {
    const inTransit = boardData.filter(b =>
      ['In Transit', 'Departed', 'Arriving'].includes(b.status)
    ).length;
    const delayed = boardData.filter(b => b.status === 'Delayed').length;
    const completed = boardData.filter(b => b.status === 'Completed').length;

    document.getElementById('stat-active').textContent = inTransit;
    document.getElementById('stat-delayed').textContent = delayed;
    document.getElementById('stat-completed').textContent = completed;
  }).catch(() => {});
}

// ========================
// RENDER BUS TABLE
// ========================

function renderBusTable() {
  const tbody = document.getElementById('bus-table-body');

  if (allBuses.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="7" style="text-align:center; padding:40px; color:var(--text-muted);">
        No buses found. Click "+ Add Bus" to create one.
      </td></tr>`;
    return;
  }

  fetchAPI('/api/tracking/board').then(boardData => {
    const statusMap = {};
    boardData.forEach(b => { statusMap[b._id] = b; });

    tbody.innerHTML = allBuses.map(bus => {
      const route = bus.route || bus.routeId || {};
      const routeName = route.routeName || 'Unknown';
      const stops = route.stops || [];
      const boardInfo = statusMap[bus._id] || {};
      const status = boardInfo.status || 'Unknown';
      const badgeClass = getStatusBadgeClass(status);
      const gpsClass = bus.gpsEnabled ? 'gps-on' : 'gps-off';
      const gpsLabel = bus.gpsEnabled ? '📡 ON' : '📡 OFF';

      const stopOptions = stops.map((s, i) =>
        `<option value="${i}">${s.name}</option>`
      ).join('');

      return `
        <tr data-bus-id="${bus._id}">
          <td>
            <div class="bus-num">${bus.busNumber}</div>
          </td>
          <td style="max-width:150px;">
            <span style="font-size:0.85rem; color:var(--text-secondary);">${routeName}</span>
          </td>
          <td style="font-family:var(--font-mono); font-size:0.85rem;">${formatTime(bus.departureTime)}</td>
          <td><span class="badge ${badgeClass}">${status}</span></td>
          <td>
            <button class="action-btn ${gpsClass}" onclick="toggleGPS('${bus._id}')" title="Toggle GPS">${gpsLabel}</button>
          </td>
          <td>
            <div class="delay-inline">
              <input type="number" min="0" max="120" value="${bus.delayMinutes || 0}" id="delay-${bus._id}" placeholder="0">
              <button class="action-btn" onclick="injectDelay('${bus._id}')" title="Apply delay">Set</button>
            </div>
          </td>
          <td>
            <div class="action-btns">
              <button class="action-btn" onclick="viewOnMap('${bus._id}')" title="View on map">🗺️</button>
              <select class="move-select" onchange="moveBus('${bus._id}', this.value)" title="Move to stop">
                <option value="">Move to...</option>
                ${stopOptions}
              </select>
            </div>
          </td>
        </tr>`;
    }).join('');
  }).catch(() => {
    tbody.innerHTML = allBuses.map(bus => {
      const route = bus.route || bus.routeId || {};
      return `
        <tr>
          <td class="bus-num">${bus.busNumber}</td>
          <td>${route.routeName || 'Unknown'}</td>
          <td>${formatTime(bus.departureTime)}</td>
          <td><span class="badge badge-not-started">--</span></td>
          <td>${bus.gpsEnabled ? 'ON' : 'OFF'}</td>
          <td>${bus.delayMinutes || 0}m</td>
          <td>-</td>
        </tr>`;
    }).join('');
  });
}

// Bus CRUD functions removed as requested

// ========================
// ADMIN ACTIONS
// ========================

async function toggleGPS(busId) {
  try {
    await fetchWithAuth(`/api/buses/${busId}/gps`, { method: 'PATCH' });
    showToast('GPS toggled.', 'info');
    fetchAllBuses();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

async function injectDelay(busId) {
  const input = document.getElementById(`delay-${busId}`);
  const delayMinutes = parseInt(input.value) || 0;

  try {
    await fetchWithAuth(`/api/buses/${busId}/delay`, {
      method: 'PATCH',
      body: JSON.stringify({ delayMinutes })
    });
    showToast(`Delay set to ${delayMinutes} minutes.`, 'info');
    fetchAllBuses();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

async function moveBus(busId, stopIndex) {
  if (stopIndex === '') return;

  try {
    await fetchWithAuth(`/api/buses/${busId}/move`, {
      method: 'PATCH',
      body: JSON.stringify({ stopIndex: parseInt(stopIndex) })
    });
    showToast(`Bus moved to stop ${parseInt(stopIndex) + 1}.`, 'info');
    fetchAllBuses();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

function viewOnMap(busId) {
  window.open(`/map.html?id=${busId}&admin=true`, '_blank');
}

async function resetSimulation() {
  try {
    showToast('Resetting simulations...', 'info');
    await fetchWithAuth('/api/buses/reset', { method: 'POST' });
    showToast('✅ All simulations reset — fast demo mode!', 'success');
    fetchAllBuses();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

async function syncWithWebsite() {
  try {
    showToast('🌐 Syncing with LNMIIT website... Please wait.', 'info');
    document.getElementById('sync-btn').disabled = true;
    
    await fetchWithAuth('/api/buses/seed', { method: 'POST' });
    
    showToast('✅ Database successfully synced!', 'success');
    fetchAllBuses();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  } finally {
    document.getElementById('sync-btn').disabled = false;
  }
}

// Route Management functions removed as requested

// ========================
// INIT
// ========================

// Init
fetchAllBuses();

// Poll every 5 seconds
setInterval(() => {
  fetchAllBuses();
  fetchNotices();
}, 5000);

// ========================
// NOTICE MANAGEMENT
// ========================

let allNotices = [];

async function fetchNotices() {
  try {
    const data = await fetchAPI('/api/notices');
    allNotices = data;
    renderNoticeTable();
  } catch (err) {
    console.error('Failed to fetch notices:', err);
  }
}

function renderNoticeTable() {
  const tbody = document.getElementById('notice-table-body');
  if (!tbody) return;

  if (allNotices.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="4" style="text-align:center; padding:20px; color:var(--text-muted);">
        No notices found.
      </td></tr>`;
    return;
  }

  tbody.innerHTML = allNotices.map(notice => {
    return `
      <tr>
        <td><strong>${notice.title}</strong></td>
        <td>${notice.message}</td>
        <td style="font-size:0.85rem; color:var(--text-secondary);">${new Date(notice.createdAt).toLocaleString()}</td>
        <td>
          <button class="action-btn" style="color:var(--accent-red);" onclick="deleteNotice('${notice._id}')" title="Delete Notice">🗑️</button>
        </td>
      </tr>
    `;
  }).join('');
}

async function createNotice() {
  const titleInput = document.getElementById('notice-title');
  const messageInput = document.getElementById('notice-message');
  
  if (!titleInput.value || !messageInput.value) {
    showToast('Title and message are required.', 'error');
    return;
  }

  try {
    await fetchWithAuth('/api/notices', {
      method: 'POST',
      body: JSON.stringify({
        title: titleInput.value,
        message: messageInput.value
      })
    });
    
    showToast('Notice created and emails sent.', 'success');
    titleInput.value = '';
    messageInput.value = '';
    fetchNotices();
  } catch (err) {
    showToast('Failed to create notice: ' + err.message, 'error');
  }
}

async function deleteNotice(id) {
  if (!confirm('Are you sure you want to delete this notice?')) return;

  try {
    await fetchWithAuth(`/api/notices/${id}`, { method: 'DELETE' });
    showToast('Notice deleted.', 'success');
    fetchNotices();
  } catch (err) {
    showToast('Failed to delete notice: ' + err.message, 'error');
  }
}

// Init notices
fetchNotices();

