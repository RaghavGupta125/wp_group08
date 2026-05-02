/**
 * API Helper — Shared fetch wrapper (no auth required)
 */

const API_BASE = '';

async function fetchAPI(url, options = {}) {
  try {
    const response = await fetch(`${API_BASE}${url}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `HTTP ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error(`API Error [${url}]:`, error.message);
    throw error;
  }
}

// Secure fetch for admin routes
async function fetchWithAuth(url, options = {}) {
  const token = localStorage.getItem('busTrackerToken');
  
  if (!token) {
    window.location.href = '/login.html';
    throw new Error('Not authenticated');
  }

  try {
    const response = await fetch(`${API_BASE}${url}`, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...options.headers
      },
      ...options
    });

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401) {
        logout(); // Token expired or invalid
      }
      throw new Error(data.error || `HTTP ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error(`Auth API Error [${url}]:`, error.message);
    throw error;
  }
}

// Role helpers
function isAdmin() {
  return localStorage.getItem('busTrackerToken') !== null;
}

function initRole() {
  // No longer needed, auth is handled by tokens
}

function logout() {
  localStorage.removeItem('busTrackerToken');
  localStorage.removeItem('busTrackerUser');
  window.location.href = '/index.html';
}
