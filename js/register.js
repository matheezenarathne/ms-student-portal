// Theme Setup
const savedTheme = localStorage.getItem('theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);

document.getElementById('theme-toggle').addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
});

let currentUser = null;
let badgesList = [];

// Initialize Page
async function initRegistration() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    window.location.href = 'index.html';
    return;
  }
  currentUser = session.user;

  // Redirect if already registered
  const { data: existing } = await supabaseClient
    .from('students')
    .select('student_id')
    .eq('auth_uid', currentUser.id)
    .maybeSingle();

  if (existing) {
    window.location.href = 'dashboard.html';
    return;
  }

  // Pre-fill Google Email & Name if available
  document.getElementById('email').value = currentUser.email;
  if (currentUser.user_metadata?.full_name) {
    const parts = currentUser.user_metadata.full_name.split(' ');
    document.getElementById('first_name').value = parts[0] || '';
    document.getElementById('last_name').value = parts.slice(1).join(' ') || '';
  }

  // Load Active Badges from Database
  const { data: badges, error } = await supabaseClient
    .from('badges')
    .select('*')
    .eq('is_active', true)
    .order('exam_year', { ascending: true });

  const badgeSelect = document.getElementById('badge_id');
  if (badges && badges.length > 0) {
    badgesList = badges;
    badgeSelect.innerHTML = '<option value="">-- Select A/L Exam Year & Class --</option>' +
      badges.map(b => `<option value="${b.id}">${b.display_name}</option>`).join('');
  } else {
    badgeSelect.innerHTML = '<option value="">No active badges found</option>';
  }
}

// Handle Form Submit
document.getElementById('registration-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const submitBtn = document.getElementById('submit-btn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Registering...';

  const selectedBadgeId = parseInt(document.getElementById('badge_id').value);
  const selectedBadge = badgesList.find(b => b.id === selectedBadgeId);

  const studentPayload = {
    auth_uid: currentUser.id,
    email: currentUser.email,
    first_name: document.getElementById('first_name').value.trim(),
    last_name: document.getElementById('last_name').value.trim(),
    nic: document.getElementById('nic').value.trim(),
    dob: document.getElementById('dob').value,
    phone: document.getElementById('phone').value.trim(),
    whatsapp: document.getElementById('whatsapp').value.trim(),
    school: document.getElementById('school').value.trim(),
    exam_year: selectedBadge.exam_year,
    badge_id: selectedBadgeId,
    centre: document.getElementById('centre').value,
    medium: document.getElementById('medium').value,
    stream: document.getElementById('stream').value,
    address_line1: document.getElementById('address_line1').value.trim(),
    address_line2: document.getElementById('address_line2').value.trim(),
    district: document.getElementById('district').value.trim(),
    guardian_name: document.getElementById('guardian_name').value.trim(),
    guardian_phone: document.getElementById('guardian_phone').value.trim()
  };

  const { data, error } = await supabaseClient
    .from('students')
    .insert([studentPayload])
    .select()
    .single();

  if (error) {
    alert('Registration Failed: ' + error.message);
    submitBtn.disabled = false;
    submitBtn.textContent = 'Complete Registration & Generate Student ID';
    return;
  }

  // Show Generated Student ID & QR Code
  const newId = data.student_id.toString();
  document.getElementById('generated-id').textContent = newId;
  
  const qrContainer = document.getElementById('qrcode-container');
  qrContainer.innerHTML = '';
  new QRCode(qrContainer, {
    text: `MS-STUDENT-${newId}`,
    width: 160,
    height: 160
  });

  document.getElementById('success-modal').classList.remove('hidden');
});

// Download QR Code
document.getElementById('download-qr-btn').addEventListener('click', () => {
  const canvas = document.querySelector('#qrcode-container canvas');
  const img = document.querySelector('#qrcode-container img');
  const link = document.createElement('a');
  const idText = document.getElementById('generated-id').textContent;
  link.download = `Student-QR-${idText}.png`;
  link.href = canvas ? canvas.toDataURL('image/png') : img.src;
  link.click();
});

document.getElementById('go-dashboard-btn').addEventListener('click', () => {
  window.location.href = 'dashboard.html';
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  await supabaseClient.auth.signOut();
  window.location.href = 'index.html';
});

initRegistration();