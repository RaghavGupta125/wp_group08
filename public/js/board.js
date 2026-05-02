/**
 * Departure Board Logic
 * Polls /api/tracking/board every 5 seconds
 * Renders bus rows, handles filters, search, multi-stop expansion
 */

let boardData = [];
let activeFilter = 'all';
let searchQuery = '';
let expandedBuses = new Set();

// — Clock — 
function updateClock() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const dateStr = now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  
  document.getElementById('clock-time').textContent = timeStr;
  document.getElementById('clock-date').textContent = dateStr.toUpperCase();
}

setInterval(updateClock, 1000);
updateClock();

// — Data Fetching — 
async function fetchBoardData() {
  try {
    const data = await fetchAPI('/api/tracking/board');
    boardData = data;
    renderBoard();
    pulseUpdateDot();
  } catch (err) {
    console.error('Failed to fetch board:', err);
  }
}

function pulseUpdateDot() {
  const dot = document.getElementById('update-dot');
  dot.classList.add('pulse');
  setTimeout(() => dot.classList.remove('pulse'), 600);
}

// — Filtering — 
function getFilteredData() {
  let data = [...boardData];

  // Apply filter
  if (activeFilter === 'on-time') {
    data = data.filter(b => b.status === 'On Time' || b.status === 'Arriving');
  } else if (activeFilter === 'delayed') {
    data = data.filter(b => b.status === 'Delayed');
  } else if (activeFilter === 'in-transit') {
    data = data.filter(b => b.status === 'In Transit' || b.status === 'Departed' || b.status === 'Arriving');
  }

  // Apply search
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    data = data.filter(b =>
      b.destination.toLowerCase().includes(q) ||
      b.busNumber.toLowerCase().includes(q) ||
      (b.stops && b.stops.some(s => s.name.toLowerCase().includes(q)))
    );
  }

  return data;
}

// — Rendering — 
function renderBoard() {
  const body = document.getElementById('board-body');
  const data = getFilteredData();

  if (data.length === 0) {
    body.innerHTML = `
      <div class="board-empty">
        <div class="board-empty-icon">🚌</div>
        <div class="board-empty-text">No departures found</div>
      </div>`;
    return;
  }

  let html = '';

  data.forEach(bus => {
    const isExpanded = expandedBuses.has(bus._id);
    const badgeClass = getStatusBadgeClass(bus.status);
    const departTime = formatTime(bus.departureTime);
    const adminMode = isAdmin();
    const canViewMap = adminMode || (bus.visible && bus.gpsEnabled);

    // Main row
    html += `<div class="board-row" data-bus-id="${bus._id}">`;
    html += `<div class="bus-number">${bus.busNumber.split('-').slice(-1)[0]}</div>`;
    html += `<div class="destination">`;
    
    if (bus.hasMultipleStops) {
      html += `<button class="expand-toggle ${isExpanded ? 'expanded' : ''}" 
                onclick="toggleExpand('${bus._id}')" title="Show all stops">▼</button>`;
    }
    html += `${bus.destination}`;
    if (bus.delayMinutes > 0) {
      html += ` <span style="font-size:0.75rem;color:var(--accent-red);">(+${bus.delayMinutes}m)</span>`;
    }
    html += `</div>`;
    
    html += `<div class="departs">${departTime}</div>`;
    html += `<div><span class="badge ${badgeClass}">${bus.status}</span></div>`;
    html += `<div>`;
    
    if (canViewMap) {
      html += `<button class="view-map-btn" onclick="viewOnMap('${bus._id}')">📍 View</button>`;
    } else {
      html += `<button class="view-map-btn" disabled title="${!bus.gpsEnabled ? 'GPS is OFF' : 'Not yet visible'}">📍 View</button>`;
    }
    
    html += `</div>`;
    html += `</div>`;

    // Sub-rows (expanded stops)
    if (bus.hasMultipleStops) {
      html += `<div class="sub-rows ${isExpanded ? 'expanded' : ''}">`;
      bus.stops.forEach((stop, idx) => {
        const isFinal = idx === bus.stops.length - 1;
        html += `<div class="sub-row">`;
        html += `<div></div>`;
        html += `<div class="stop-name">${stop.name}${isFinal ? ' <span style="color:var(--accent-gold);font-size:0.7rem;">FINAL</span>' : ''}</div>`;
        html += `<div class="stop-time">${formatTime(stop.scheduledTime)}</div>`;
        html += `<div></div>`;
        html += `<div></div>`;
        html += `<div></div>`;
        html += `</div>`;
      });
      html += `</div>`;
    }
  });

  body.innerHTML = html;
}

function toggleExpand(busId) {
  if (expandedBuses.has(busId)) {
    expandedBuses.delete(busId);
  } else {
    expandedBuses.add(busId);
  }
  renderBoard();
}

function viewOnMap(busId) {
  const suffix = isAdmin() ? '&admin=true' : '';
  window.location.href = `/map.html?id=${busId}${suffix}`;
}

// — Filter Buttons — 
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.filter;
    renderBoard();
  });
});

// — Search — 
document.getElementById('search-input').addEventListener('input', debounce(function (e) {
  searchQuery = e.target.value;
  renderBoard();
}, 250));

// — Polling — 
fetchBoardData();
fetchPublicNotices();

setInterval(() => {
  fetchBoardData();
  fetchPublicNotices();
}, 5000);

// — Notices & Subscriptions —
async function fetchPublicNotices() {
  try {
    const data = await fetchAPI('/api/notices');
    const banner = document.getElementById('notice-banner');
    const titleEl = document.getElementById('notice-banner-title');
    const msgEl = document.getElementById('notice-banner-message');

    if (data && data.length > 0) {
      // Show the most recent notice
      const latest = data[0];
      titleEl.textContent = latest.title;
      msgEl.textContent = latest.message;
      banner.style.display = 'block';
    } else {
      banner.style.display = 'none';
    }
  } catch (err) {
    console.error('Failed to fetch notices:', err);
  }
}

async function subscribeToNotices() {
  const emailInput = document.getElementById('subscribe-email');
  const email = emailInput.value.trim();

  if (!email) {
    showToast('Please enter a valid email address.', 'error');
    return;
  }

  try {
    // Assuming fetchAPI isn't set up for this specific POST without auth since it's a public endpoint
    // wait, fetchAPI is in utils.js. Let's just use standard fetch to be safe.
    const res = await fetch('/api/notices/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to subscribe');
    
    showToast('Subscribed successfully!', 'success');
    emailInput.value = '';
  } catch (err) {
    showToast(err.message, 'error');
  }
}

