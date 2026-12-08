(function () {
  const PORTAL_BASE_PATH = '/ms-student-portal/';
  const LIVE_ORIGIN = 'https://matheezenarathne.github.io';

  function hasAuthClient(obj) {
    return !!(obj && obj.auth && typeof obj.auth.signInWithOAuth === 'function');
  }

  function getClient() {
    if (hasAuthClient(window.supabaseClient)) return window.supabaseClient;
    if (hasAuthClient(window.sb)) return window.sb;
    if (hasAuthClient(window.db)) return window.db;
    if (hasAuthClient(window.client)) return window.client;
    if (hasAuthClient(window.supabase)) return window.supabase;

    for (const key of Object.keys(window)) {
      try {
        const val = window[key];
        if (val && typeof val === 'object' && hasAuthClient(val)) {
          return val;
        }
      } catch (_) {}
    }

    // Supabase CDN library තිබේ නම් URL/Key මඟින් client සෑදීම
    if (
      window.supabase &&
      typeof window.supabase.createClient === 'function' &&
      typeof SUPABASE_URL === 'string' &&
      typeof SUPABASE_ANON_KEY === 'string'
    ) {
      const created = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      window.supabaseClient = created;
      return created;
    }

    return null;
  }

  function isGitHubPages() {
    return window.location.hostname.endsWith('github.io');
  }

  function getRedirectTarget() {
    if (isGitHubPages()) {
      return LIVE_ORIGIN + PORTAL_BASE_PATH + 'dashboard.html';
    }
    const loc = window.location;
    const dir = loc.pathname.substring(0, loc.pathname.lastIndexOf('/') + 1);
    return loc.origin + dir + 'dashboard.html';
  }

  function setStatus(msg) {
    const el =
      document.getElementById('auth-status-msg') ||
      document.getElementById('status-msg');
    if (el) {
      el.textContent = msg || '';
    }
  }

  async function signInWithGoogle() {
    const client = getClient();
    if (!client) {
      const msg = 'Supabase client initialize වෙලා නෑ. js/supabase-config.js බලන්න.';
      setStatus(msg);
      alert(msg);
      return;
    }

    const redirectTo = getRedirectTarget();
    setStatus('Google sign-in වෙත යොමු කරමින්...');

    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectTo
      }
    });

    if (error) {
      setStatus('Login error: ' + error.message);
      alert('Google Login Error: ' + error.message);
    }
  }

  async function signOut() {
    const client = getClient();
    if (client && client.auth && typeof client.auth.signOut === 'function') {
      await client.auth.signOut();
    }
    if (isGitHubPages()) {
      window.location.href = LIVE_ORIGIN + PORTAL_BASE_PATH + 'index.html';
    } else {
      const loc = window.location;
      const dir = loc.pathname.substring(0, loc.pathname.lastIndexOf('/') + 1);
      window.location.href = loc.origin + dir + 'index.html';
    }
  }

  function handleGitHubRootCallback() {
    if (!isGitHubPages()) return;

    const hash = window.location.hash || '';
    const hasToken =
      hash.includes('access_token=') ||
      hash.includes('error_description=') ||
      window.location.search.includes('code=');

    if (hasToken && !window.location.pathname.startsWith(PORTAL_BASE_PATH)) {
      window.location.replace(LIVE_ORIGIN + PORTAL_BASE_PATH + 'dashboard.html' + hash);
    }
  }

  function attachLoginButton() {
    const btn =
      document.getElementById('google-login-btn') ||
      document.getElementById('login-google') ||
      document.getElementById('google-signin-btn') ||
      document.querySelector('[data-google-login]');

    if (btn && !btn.dataset.authBound) {
      btn.dataset.authBound = 'true';
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        signInWithGoogle();
      });
    }
  }

  window.signInWithGoogle = signInWithGoogle;
  window.signOut = signOut;

  handleGitHubRootCallback();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachLoginButton);
  } else {
    attachLoginButton();
  }
})();