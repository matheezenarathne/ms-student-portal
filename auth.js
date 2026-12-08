// Theme Initialization
const savedTheme = localStorage.getItem('theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);

const themeBtn = document.getElementById('theme-toggle');
if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  });
}

// Check current session on load
async function checkUserSession() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    await routeUser(session.user);
  }
}

// Route user based on whether they are already registered
async function routeUser(user) {
  // Check if student profile exists
  const { data: student, error } = await supabaseClient
    .from('students')
    .select('student_id')
    .eq('auth_uid', user.id)
    .maybeSingle();

  if (student) {
    window.location.href = 'dashboard.html';
  } else {
    window.location.href = 'register.html';
  }
}

// Google Sign-In Trigger
const googleBtn = document.getElementById('google-login-btn');
if (googleBtn) {
  googleBtn.addEventListener('click', async () => {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + '/index.html'
      }
    });
    if (error) alert('Login Error: ' + error.message);
  });
}

checkUserSession();