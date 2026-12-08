const savedTheme = localStorage.getItem('theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);

let marksChartInstance = null;
let studentProfile = null;
let allStudentExams = [];
let currentPage = 1;

document.getElementById('theme-toggle').addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  if (marksChartInstance) renderMarksChart(allStudentExams);
});

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good Morning';
  if (hour >= 12 && hour < 17) return 'Good Afternoon';
  if (hour >= 17 && hour < 21) return 'Good Evening';
  return 'Good Night';
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    item.classList.add('active');

    const tabName = item.getAttribute('data-tab');
    document.querySelectorAll('.tab-content').forEach(sec => sec.classList.add('hidden'));
    document.getElementById('tab-' + tabName).classList.remove('hidden');

    if (tabName === 'gallery') loadGallery();
    if (tabName === 'profile') renderProfile();
  });
});

document.querySelectorAll('.sub-tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sub-tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const sub = btn.getAttribute('data-subtab');
    document.querySelectorAll('.subtab-panel').forEach(p => p.classList.add('hidden'));
    document.getElementById('subtab-' + sub).classList.remove('hidden');
  });
});

async function initDashboard() {
  try {
    if (typeof supabaseClient === 'undefined') {
      throw new Error('supabaseClient is not defined. Check js/supabase-config.js');
    }

    const { data: { session }, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError) throw new Error('Session Error: ' + sessionError.message);

    if (!session) {
      window.location.href = 'index.html';
      return;
    }

    const user = session.user;

    const { data: adminRow } = await supabaseClient
      .from('admins')
      .select('email')
      .eq('email', user.email)
      .maybeSingle();

    if (adminRow) {
      document.getElementById('admin-link').classList.remove('hidden');
    }

    const { data: student, error: studentError } = await supabaseClient
      .from('students')
      .select('*, badges(display_name, badge_type, exam_year)')
      .eq('auth_uid', user.id)
      .maybeSingle();

    if (studentError) throw new Error('Student Error: ' + studentError.message);

    if (!student) {
      window.location.href = 'register.html';
      return;
    }

    studentProfile = student;

    const fullName = `${student.first_name} ${student.last_name}`;
    document.getElementById('greeting-text').textContent = `${getTimeGreeting()}, ${fullName}!`;
    document.getElementById('student-subtitle').textContent = `${student.school} • ${student.stream}`;
    document.getElementById('badge-pill').textContent = student.badges?.display_name || `${student.exam_year} Batch`;
    document.getElementById('home-student-id').textContent = student.student_id;
    document.getElementById('home-centre').textContent = `Centre: ${student.centre}`;

    const miniQr = document.getElementById('mini-qr');
    miniQr.innerHTML = '';
    if (typeof QRCode !== 'undefined') {
      new QRCode(miniQr, {
        text: `MS-STUDENT-${student.student_id}`,
        width: 64,
        height: 64
      });
    }

    const { data: badges } = await supabaseClient.from('badges').select('*').order('exam_year');
    const filterBadge = document.getElementById('filter-badge');
    if (badges) {
      filterBadge.innerHTML = badges.map(b =>
        `<option value="${b.id}" ${b.id === student.badge_id ? 'selected' : ''}>${b.display_name}</option>`
      ).join('');
    }

    await loadStudentMarksData();
  } catch (err) {
    document.getElementById('student-subtitle').textContent = err.message;
    alert(err.message);
  }
}

async function loadStudentMarksData() {
  const { data: myMarks } = await supabaseClient
    .from('marks')
    .select('exam_id, mark, exams(id, title, test_no, exam_date, is_published)')
    .eq('student_id', studentProfile.student_id);

  if (!myMarks || myMarks.length === 0) {
    renderMarksChart([]);
    renderOverview([]);
    renderHistoryTable();
    return;
  }

  const publishedRows = myMarks.filter(m => m.exams && m.exams.is_published);
  const examIds = publishedRows.map(m => m.exam_id);

  const { data: allExamMarks } = await supabaseClient
    .from('marks')
    .select('exam_id, student_id, mark')
    .in('exam_id', examIds);

  allStudentExams = publishedRows.map(row => {
    const examPool = (allExamMarks || []).filter(x => x.exam_id === row.exam_id);
    const avg = examPool.length
      ? (examPool.reduce((sum, x) => sum + Number(x.mark), 0) / examPool.length).toFixed(1)
      : '0.0';

    const higherCount = examPool.filter(x => Number(x.mark) > Number(row.mark)).length;
    const rank = higherCount + 1;

    return {
      exam_id: row.exam_id,
      title: row.exams.title,
      test_no: row.exams.test_no,
      exam_date: row.exams.exam_date,
      mark: Number(row.mark),
      class_avg: avg,
      rank: rank
    };
  });

  allStudentExams.sort((a, b) => new Date(b.exam_date) - new Date(a.exam_date) || b.exam_id - a.exam_id);

  const latest = allStudentExams[0];
  document.getElementById('home-latest-mark').textContent = `${latest.mark}%`;
  document.getElementById('home-latest-exam').textContent = latest.title;

  renderMarksChart([...allStudentExams].reverse());
  renderOverview(allStudentExams);
  renderHistoryTable();
}

function renderMarksChart(chronologicalExams) {
  const ctx = document.getElementById('marksLineChart').getContext('2d');
  if (marksChartInstance) marksChartInstance.destroy();

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const lineColor = isDark ? '#38bdf8' : '#0284c7';
  const textColor = isDark ? '#cbd5e1' : '#475569';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

  marksChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: chronologicalExams.map(e => e.title),
      datasets: [{
        label: 'Total Mark (%)',
        data: chronologicalExams.map(e => e.mark),
        borderColor: lineColor,
        backgroundColor: lineColor,
        tension: 0.3,
        pointRadius: 4,
        fill: false
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { min: 0, max: 100, ticks: { color: textColor }, grid: { color: gridColor } },
        x: { ticks: { color: textColor }, grid: { display: false } }
      },
      plugins: {
        legend: { labels: { color: textColor } }
      }
    }
  });
}

function renderOverview(examsList) {
  if (!examsList.length) return;
  const count = examsList.length;
  const avg = (examsList.reduce((s, e) => s + e.mark, 0) / count).toFixed(1);
  const bestRank = Math.min(...examsList.map(e => e.rank));
  const highestObj = examsList.reduce((best, cur) => cur.mark > best.mark ? cur : best, examsList[0]);

  document.getElementById('ov-avg').textContent = `${avg}%`;
  document.getElementById('ov-avg-sub').textContent = `Across ${count} exams`;
  document.getElementById('ov-best-rank').textContent = `#${bestRank}`;
  document.getElementById('ov-count').textContent = count;
  document.getElementById('ov-badge-label').textContent = studentProfile.badges?.display_name || 'Published exams';
  document.getElementById('ov-high').textContent = `${highestObj.mark}%`;
  document.getElementById('ov-high-exam').textContent = highestObj.title;
}

function renderHistoryTable() {
  const pageSize = parseInt(document.getElementById('history-page-size').value, 10);
  const totalPages = Math.max(1, Math.ceil(allStudentExams.length / pageSize));
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * pageSize;
  const pageItems = allStudentExams.slice(start, start + pageSize);
  const tbody = document.getElementById('history-tbody');

  if (!pageItems.length) {
    tbody.innerHTML = '<tr><td colspan="4">No exam records found.</td></tr>';
  } else {
    tbody.innerHTML = pageItems.map(item => `
      <tr>
        <td><strong>${item.title}</strong><br><small style="color: var(--text-secondary);">${studentProfile.centre}</small></td>
        <td><span class="mark-pill">${item.mark}%</span></td>
        <td>${item.class_avg}%</td>
        <td><strong>#${item.rank}</strong></td>
      </tr>
    `).join('');
  }

  document.getElementById('page-info').textContent = `Page ${currentPage} of ${totalPages}`;
  document.getElementById('prev-page-btn').disabled = currentPage <= 1;
  document.getElementById('next-page-btn').disabled = currentPage >= totalPages;
}

document.getElementById('history-page-size').addEventListener('change', () => { currentPage = 1; renderHistoryTable(); });
document.getElementById('prev-page-btn').addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderHistoryTable(); } });
document.getElementById('next-page-btn').addEventListener('click', () => { if (currentPage < Math.ceil(allStudentExams.length / parseInt(document.getElementById('history-page-size').value, 10))) { currentPage++; renderHistoryTable(); } });

document.getElementById('view-top10-btn').addEventListener('click', async () => {
  const badgeId = parseInt(document.getElementById('filter-badge').value, 10);
  const testNo = document.getElementById('filter-test-no').value.trim();
  const centre = document.getElementById('filter-centre').value;
  const resultArea = document.getElementById('top10-result-area');

  resultArea.innerHTML = '<p style="color: var(--text-secondary);">Loading Top 10...</p>';

  let examQuery = supabaseClient.from('exams').select('id, title').eq('badge_id', badgeId).eq('is_published', true);
  if (testNo) examQuery = examQuery.eq('test_no', testNo);

  const { data: exams } = await examQuery;
  if (!exams || !exams.length) {
    resultArea.innerHTML = '<p style="color: var(--danger);">No published exam found for the selected filters.</p>';
    return;
  }

  const targetExam = exams[0];

  const { data: marksRows } = await supabaseClient
    .from('marks')
    .select('mark, students!inner(student_id, first_name, last_name, centre)')
    .eq('exam_id', targetExam.id)
    .eq('students.centre', centre)
    .order('mark', { ascending: false })
    .limit(10);

  if (!marksRows || !marksRows.length) {
    resultArea.innerHTML = `<p style="color: var(--text-secondary);">No marks recorded for ${targetExam.title} (${centre}).</p>`;
    return;
  }

  resultArea.innerHTML = `
    <h4 style="margin-bottom: 12px;">Top 10 — ${targetExam.title} (${centre})</h4>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>RANK</th>
            <th>STUDENT ID</th>
            <th>STUDENT NAME</th>
            <th>MARK</th>
          </tr>
        </thead>
        <tbody>
          ${marksRows.map((row, idx) => `
            <tr>
              <td><strong>#${idx + 1}</strong></td>
              <td>${row.students.student_id}</td>
              <td>${row.students.first_name} ${row.students.last_name}</td>
              <td><span class="mark-pill">${row.mark}%</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
});

async function loadGallery() {
  const grid = document.getElementById('gallery-grid');
  const { data: items } = await supabaseClient.from('gallery').select('*').order('created_at', { ascending: false });
  if (!items || !items.length) {
    grid.innerHTML = '<p style="color: var(--text-secondary);">No photos in gallery yet.</p>';
    return;
  }
  grid.innerHTML = items.map(g => `
    <div class="gallery-item">
      <img src="${g.image_url}" alt="${g.title || 'Class Photo'}">
      <div class="gallery-caption">${g.title || ''}</div>
    </div>
  `).join('');
}

function renderProfile() {
  if (!studentProfile) return;
  const s = studentProfile;
  const fields = [
    ['Student ID', s.student_id],
    ['Full Name', `${s.first_name} ${s.last_name}`],
    ['Email', s.email],
    ['Batch / Badge', s.badges?.display_name || s.exam_year],
    ['Centre', s.centre],
    ['School', s.school],
    ['Medium / Stream', `${s.medium} / ${s.stream}`],
    ['NIC', s.nic],
    ['Date of Birth', s.dob],
    ['Mobile / WhatsApp', `${s.phone} / ${s.whatsapp}`],
    ['Address', `${s.address_line1}${s.address_line2 ? ', ' + s.address_line2 : ''} (${s.district})`],
    ['Guardian', `${s.guardian_name} (${s.guardian_phone})`]
  ];
  document.getElementById('profile-details').innerHTML = fields.map(([k, v]) => `
    <div class="form-group">
      <label>${k}</label>
      <input type="text" class="form-control" value="${v}" disabled>
    </div>
  `).join('');
}

document.getElementById('mini-qr').addEventListener('click', () => {
  if (!studentProfile) return;
  document.getElementById('modal-id-text').textContent = `ID: ${studentProfile.student_id}`;
  const box = document.getElementById('modal-qr-box');
  box.innerHTML = '';
  new QRCode(box, { text: `MS-STUDENT-${studentProfile.student_id}`, width: 180, height: 180 });
  document.getElementById('qr-modal').classList.remove('hidden');
});

document.getElementById('close-qr-modal').addEventListener('click', () => {
  document.getElementById('qr-modal').classList.add('hidden');
});

document.getElementById('modal-download-btn').addEventListener('click', () => {
  const canvas = document.querySelector('#modal-qr-box canvas');
  const img = document.querySelector('#modal-qr-box img');
  const link = document.createElement('a');
  link.download = `Student-QR-${studentProfile.student_id}.png`;
  link.href = canvas ? canvas.toDataURL('image/png') : img.src;
  link.click();
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  await supabaseClient.auth.signOut();
  window.location.href = 'index.html';
});

initDashboard();