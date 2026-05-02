/**
 * role.js — UI updates based on auth state
 * Include AFTER api.js on every page.
 */

(function() {
  function applyRole() {
    const adminMode = isAdmin();
    const username = localStorage.getItem('busTrackerUser');

    // Show admin-only nav links
    document.querySelectorAll('.admin-only').forEach(el => {
      el.style.display = adminMode ? '' : 'none';
    });

    // Update nav-right with Login / Logout buttons
    const navRight = document.querySelector('.nav-right');
    if (navRight) {
      if (adminMode) {
        navRight.innerHTML = `
          <div class="user-welcome" style="margin-right: 15px; color: var(--text-secondary); display: flex; align-items: center;">
            👤 ${username}
          </div>
          <button class="btn btn-primary" onclick="logout()" style="padding: 6px 12px; font-size: 0.9rem; margin-left: 10px;">
            Logout
          </button>
        `;
      } else {
        navRight.innerHTML = `
          <button class="btn btn-primary" onclick="window.location.href='/login.html'" style="padding: 6px 12px; font-size: 0.9rem;">
            Admin Login
          </button>
        `;
      }
    }

    // Admin panel guard — show/hide content
    const guard = document.getElementById('access-guard');
    const content = document.getElementById('admin-content');
    if (guard && content) {
      if (adminMode) {
        guard.style.display = 'none';
        content.style.display = '';
      } else {
        guard.style.display = 'flex';
        content.style.display = 'none';
      }
    }
  }

  // Apply current role on load
  applyRole();
})();
