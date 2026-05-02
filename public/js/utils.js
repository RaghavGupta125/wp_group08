/**
 * Shared Utilities
 */

function formatTime(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function formatTime24(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatETA(minutes) {
  if (minutes <= 0) return 'Arrived';
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function getStatusBadgeClass(status) {
  const map = {
    'On Time': 'badge-on-time',
    'Delayed': 'badge-delayed',
    'Departed': 'badge-departed',
    'In Transit': 'badge-in-transit',
    'Arriving': 'badge-arriving',
    'Completed': 'badge-completed',
    'Not Yet Started': 'badge-not-started'
  };
  return map[status] || 'badge-not-started';
}

function getStatusIcon(status) {
  const map = {
    'On Time': '●',
    'Delayed': '●',
    'Departed': '▶',
    'In Transit': '➤',
    'Arriving': '◉',
    'Completed': '✓',
    'Not Yet Started': '○'
  };
  return map[status] || '○';
}

function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    if (toast.parentNode) toast.remove();
  }, 3000);
}

function debounce(fn, delay) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}
