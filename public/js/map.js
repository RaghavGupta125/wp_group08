/**
 * Map Page — Leaflet Bus Tracking
 * Polls /api/tracking/bus/:id every 5 seconds
 * If no ?id= param, shows a bus picker instead of redirecting
 */

// Get bus ID from URL
const urlParams = new URLSearchParams(window.location.search);
const busId = urlParams.get('id');
const isAdminView = urlParams.get('admin') === 'true' || isAdmin();

// If no busId, show bus picker
if (!busId) {
  showBusPicker();
} else {
  initMap();
}

// =============================
// BUS PICKER (no ID mode)
// =============================
async function showBusPicker() {
  // Hide map wrapper, show picker
  const mapWrapper = document.querySelector('.map-wrapper');
  mapWrapper.style.display = 'none';

  const picker = document.createElement('div');
  picker.className = 'bus-picker-page';
  picker.innerHTML = `
    <div class="bus-picker-inner">
      <div class="bus-picker-label">SELECT A BUS TO TRACK</div>
      <h1 class="bus-picker-title">Live Map</h1>
      <div class="bus-picker-subtitle">Choose a bus from the board to view its location</div>
      <div id="picker-list" class="picker-list">
        <div class="board-loading"><div class="spinner"></div><span class="board-loading-text">Loading buses...</span></div>
      </div>
      <a href="/index.html" class="btn" style="margin-top:28px;">← Back to Board</a>
    </div>`;
  document.body.appendChild(picker);

  try {
    const data = await fetchAPI('/api/tracking/board');
    const list = document.getElementById('picker-list');

    if (!data || data.length === 0) {
      list.innerHTML = '<div style="color:var(--text-muted);text-align:center;padding:20px;">No buses found.</div>';
      return;
    }

    list.innerHTML = data.map(bus => {
      const badgeClass = getStatusBadgeClass(bus.status);
      const adminQ = isAdmin() ? '&admin=true' : '';
      const canView = isAdmin() || (bus.visible && bus.gpsEnabled);
      return `
        <a href="/map.html?id=${bus._id}${adminQ}" class="picker-bus-card ${canView ? '' : 'picker-disabled'}" 
           ${canView ? '' : 'onclick="return false;" title="Bus not yet visible or GPS off"'}>
          <div class="picker-bus-left">
            <div class="picker-bus-num">${bus.busNumber.split('-').slice(-1)[0]}</div>
            <div class="picker-bus-dest">${bus.destination}</div>
          </div>
          <div class="picker-bus-right">
            <span class="badge ${badgeClass}">${bus.status}</span>
          </div>
        </a>`;
    }).join('');
  } catch (err) {
    document.getElementById('picker-list').innerHTML =
      `<div style="color:var(--accent-red);text-align:center;padding:20px;">Failed to load buses.<br><small>${err.message}</small></div>`;
  }
}

// =============================
// MAP INIT
// =============================
function initMap() {
  // — Map Setup —
  const map = L.map('map', {
    zoomControl: true,
    attributionControl: true
  }).setView([19.0760, 72.8777], 12); // Mumbai default

  // Dark tile layer
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    maxZoom: 19
  }).addTo(map);

  // — Custom bus icons —
  function createBusIcon(color) {
    return L.icon({
      iconUrl: `/assets/bus-${color}.svg`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      popupAnchor: [0, -20]
    });
  }

  const busIcons = {
    red: createBusIcon('red'),
    green: createBusIcon('green'),
    yellow: createBusIcon('yellow')
  };

  // Stop marker icon
  const stopIcon = L.divIcon({
    className: 'stop-marker',
    html: '<div style="width:12px;height:12px;background:var(--accent-gold,#f5a623);border:2px solid #fff;border-radius:50%;box-shadow:0 0 8px rgba(245,166,35,0.5);"></div>',
    iconSize: [12, 12],
    iconAnchor: [6, 6]
  });

  // — State —
  let busMarker = null;
  let routePolyline = null;
  let stopMarkers = [];
  let autoFollow = true;
  let prevLat = null;
  let prevLng = null;

  // Auto-follow toggle
  document.getElementById('auto-follow-toggle').addEventListener('change', function () {
    autoFollow = this.checked;
  });

  // — Smooth marker animation —
  function animateMarker(marker, fromLat, fromLng, toLat, toLng, duration) {
    const startTime = performance.now();
    function step(currentTime) {
      const elapsed = currentTime - startTime;
      const t = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      marker.setLatLng([fromLat + (toLat - fromLat) * ease, fromLng + (toLng - fromLng) * ease]);
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // — Draw route once —
  function drawRoute(stops) {
    if (routePolyline) map.removeLayer(routePolyline);
    stopMarkers.forEach(m => map.removeLayer(m));
    stopMarkers = [];

    const latlngs = stops.map(s => [s.lat, s.lng]);

    // Glow background
    L.polyline(latlngs, { color: '#f5a623', weight: 8, opacity: 0.12, smoothFactor: 1 }).addTo(map);

    // Main line
    routePolyline = L.polyline(latlngs, {
      color: '#f5a623', weight: 3, opacity: 0.75, smoothFactor: 1, dashArray: '8, 12'
    }).addTo(map);

    // Stop markers
    stops.forEach(stop => {
      const marker = L.marker([stop.lat, stop.lng], { icon: stopIcon })
        .addTo(map)
        .bindPopup(`
          <div class="popup-title">${stop.name}</div>
          <div style="font-family:monospace;color:#8888a0;font-size:0.82rem;">
            Scheduled: ${formatTime(stop.scheduledTime)}
          </div>`);
      stopMarkers.push(marker);
    });

    map.fitBounds(routePolyline.getBounds().pad(0.15));
  }

  // — Update info panel —
  function updatePanel(data) {
    document.getElementById('panel-bus-number').textContent = data.busNumber;

    const badgeClass = getStatusBadgeClass(data.status);
    document.getElementById('panel-status').innerHTML = `<span class="badge ${badgeClass}">${data.status}</span>`;

    document.getElementById('panel-next-stop').textContent = data.eta.nextStopName || '--';
    document.getElementById('panel-next-eta').textContent = `ETA: ${formatETA(data.eta.nextStopETA)}`;
    document.getElementById('panel-final-stop').textContent = data.eta.finalStopName || '--';
    document.getElementById('panel-final-eta').textContent = `ETA: ${formatETA(data.eta.finalETA)}`;

    document.getElementById('panel-gps').innerHTML = data.gpsEnabled
      ? '<span style="color:var(--emerald);">● Online</span>'
      : '<span style="color:var(--crimson);">● Offline</span>';

    const stopsEl = document.getElementById('panel-stops');
    if (data.route && data.route.stops) {
      stopsEl.innerHTML = data.route.stops.map((stop, idx) => {
        let dotClass = '';
        if (idx < data.currentStopIndex) dotClass = 'completed';
        else if (idx === data.currentStopIndex) dotClass = 'active';
        return `
          <li class="route-stop">
            <div class="stop-dot ${dotClass}"></div>
            <div class="stop-info">
              <div class="stop-name-text">${stop.name}</div>
              <div class="stop-time-text">${formatTime(stop.scheduledTime)}</div>
            </div>
          </li>`;
      }).join('');
    }
  }

  // — Main fetch loop —
  let routeDrawn = false;

  async function fetchBusData() {
    try {
      const queryParam = isAdminView ? '?admin=true' : '';
      const data = await fetchAPI(`/api/tracking/bus/${busId}${queryParam}`);

      const overlay = document.getElementById('not-visible-overlay');
      if (!data.visible && !isAdminView) {
        overlay.style.display = 'flex';
        updatePanel(data);
        return;
      } else {
        overlay.style.display = 'none';
      }

      if (!routeDrawn && data.route && data.route.stops) {
        drawRoute(data.route.stops);
        routeDrawn = true;
      }

      if (data.position) {
        const { lat, lng } = data.position;
        const iconColor = data.color || 'yellow';

        if (!busMarker) {
          busMarker = L.marker([lat, lng], {
            icon: busIcons[iconColor] || busIcons.yellow,
            zIndexOffset: 1000
          }).addTo(map);

          busMarker.bindPopup(`
            <div class="popup-title">🚌 ${data.busNumber}</div>
            <div>Status: ${data.status}</div>
            <div>Next: ${data.eta.nextStopName}</div>`);

          prevLat = lat; prevLng = lng;
          if (autoFollow) map.setView([lat, lng], 14, { animate: true });
        } else {
          if (busIcons[iconColor]) busMarker.setIcon(busIcons[iconColor]);

          if (prevLat !== null) {
            animateMarker(busMarker, prevLat, prevLng, lat, lng, 2000);
          } else {
            busMarker.setLatLng([lat, lng]);
          }

          busMarker.setPopupContent(`
            <div class="popup-title">🚌 ${data.busNumber}</div>
            <div>Status: ${data.status}</div>
            <div>Next: ${data.eta.nextStopName}</div>
            <div>ETA: ${formatETA(data.eta.nextStopETA)}</div>`);

          prevLat = lat; prevLng = lng;
          if (autoFollow) map.panTo([lat, lng], { animate: true, duration: 1 });
        }
      }

      updatePanel(data);
    } catch (err) {
      console.error('Failed to fetch bus data:', err);
    }
  }

  fetchBusData();
  setInterval(fetchBusData, 5000);
}
