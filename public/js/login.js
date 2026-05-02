/**
 * Login Page Logic
 */

// Redirect if already logged in
if (localStorage.getItem('busTrackerToken')) {
  window.location.href = '/admin.html';
}

document.getElementById('login-form').addEventListener('submit', async function (e) {
  e.preventDefault();

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  const errorEl = document.getElementById('login-error');
  const btnEl = document.getElementById('login-btn');

  errorEl.classList.remove('visible');
  btnEl.disabled = true;
  btnEl.textContent = 'Signing in...';

  try {
    const data = await fetchAPI('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });

    localStorage.setItem('busTrackerToken', data.token);
    localStorage.setItem('busTrackerUser', data.username);
    window.location.href = '/admin.html';
  } catch (err) {
    errorEl.textContent = err.message || 'Invalid credentials. Please try again.';
    errorEl.classList.add('visible');
    btnEl.disabled = false;
    btnEl.textContent = 'Sign In';
  }
});
