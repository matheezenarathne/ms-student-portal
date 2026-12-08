(function () {
  function getClient() {
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb) return window.sb;
    if (window.supabase && typeof window.supabase.auth?.signInWithOAuth === 'function') {
      return window.supabase;
    }
    return null;
  }

  function getBaseUrl() {
    const cleanUrl = window.location.href.split('#')[0].split('?')[0];
    if (cleanUrl.endsWith('/')) {
      return cleanUrl;
    }
    return cleanUrl.substring(0, cleanUrl.lastIndexOf('/') + 1);
  }

  function setStatus(msg) {
    const el = document.getElementById('auth-status-msg') || document.getElementById('status-msg');
    if (el) {
      el.textContent = msg || '';
    }
  }

  async function signInWithGoogle() {
    const client = getClient();
    if (!client || !client.auth || typeof client.auth.signInWithOAuth !== 'function') {
      setStatus('Supabase client not initialized. Check js/supabase-config.js.');
      alert('Supabase client initialize වෙලා නෑ. js/supabase-config.js බලන්න.');
      return;
    }

    const redirectUrl = getBaseUrl() + 'dashboard.html';
    setStatus('Redirecting to Google...');

    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl
      }
    });

    if (error) {
      setStatus('Login error: ' + error.message);
      alert('Google Login Error: ' + error.message);
    } else if (!data || !data.url) {
      setStatus('No redirect URL returned from Supabase.');
    }
  }

  async function signOut() {
    const client = getClient();
    if (!client || !client.auth) return;
    await client.auth.signOut();
    window.location.href = getBaseUrl() + 'index.html';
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

  window.signInWithGoogle = sign