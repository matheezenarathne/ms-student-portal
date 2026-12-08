// Theme Setup
const savedTheme = localStorage.getItem('theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);

document.getElementById('theme-toggle').addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
});

// Verify Admin Access
async function initAdmin() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    window.location.href = 'index.html';
    return;
  }

  const { data: adminRow } = await supabaseClient
    .from('admins')
    .select('email')
    .eq('email', session.user.email)
    .maybeSingle();

  if (!adminRow) {
    alert('Access denied. Admin account required.');
    window.location.href = 'dashboard.html';
    return;
  }

  await loadDropdowns();
}

async function loadDropdowns() {
  const { data: badges } = await supabaseClient.from('badges').select('*').order('exam_year');
  const badgeSelect = document.getElementById('exam_badge_id');
  if (badges) {
    badgeSelect.innerHTML = badges.map(b => `<option value="${b.id}">${b.display_name}</option>`).join('');
  }

  const { data: exams } = await supabaseClient.from('exams').select('*').order('id', { ascending: false });
  const examSelect = document.getElementById('mark_exam_id');
  if (exams) {
    examSelect.innerHTML = exams.map(ex => `<option value="${ex.id}">${ex.title} (Test ${ex.test_no})</option>`).join('');
  }
}

// Add Badge
document.getElementById('badge-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    exam_year: parseInt(document.getElementById('badge_year').value, 10),
    badge_type: document.getElementById('badge_type').value,
    display_name: document.getElementById('badge_display').value.trim(),
    is_active: true
  };
  const { error } = await supabaseClient.from('badges').insert([payload]);
  if (error) return alert('Error: ' + error.message);
  alert('Badge added!');
  e.target.reset();
  await loadDropdowns();
});

// Create Exam
document.getElementById('exam-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    badge_id: parseInt(document.getElementById('exam_badge_id').value, 10),
    test_no: document.getElementById('exam_test_no').value.trim(),
    title: document.getElementById('exam_title').value.trim(),
    is_published: true
  };
  const { error } = await supabaseClient.from('exams').insert([payload]);
  if (error) return alert('Error: ' + error.message);
  alert('Exam created!');
  e.target.reset();
  await loadDropdowns();
});

// Save / Upsert Student Mark
document.getElementById('mark-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    exam_id: parseInt(document.getElementById('mark_exam_id').value, 10),
    student_id: parseInt(document.getElementById('mark_student_id').value, 10),
    mark: parseFloat(document.getElementById('mark_value').value)
  };
  const { error } = await supabaseClient
    .from('marks')
    .upsert([payload], { onConflict: 'exam_id,student_id' });

  if (error) return alert('Error saving mark (Check if Student ID exists): ' + error.message);
  alert('Mark saved successfully!');
  document.getElementById('mark_student_id').value = '';
  document.getElementById('mark_value').value = '';
});

// Add Gallery Photo
document.getElementById('gallery-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    image_url: document.getElementById('gallery_url').value.trim(),
    title: document.getElementById('gallery_title').value.trim()
  };
  const { error } = await supabaseClient.from('gallery').insert([payload]);
  if (error) return alert('Error: ' + error.message);
  alert('Photo added to gallery!');
  e.target.reset();
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  await supabaseClient.auth.signOut();
  window.location.href = 'index.html';
});

initAdmin();