let currentUser = null;
let currentProfile = {};
let currentLinks = [];
let selectedTheme = 'lavender';

const toast = document.getElementById('toast');
function showToast(msg = 'Yadda saxlanıldı!') {
  toast.textContent = msg;
  toast.style.display = 'block';
  setTimeout(() => { toast.style.display = 'none'; }, 2600);
}

function refreshPreview() {
  if (!currentUser) return;
  const iframe = document.getElementById('previewIframe');
  iframe.src = `/${currentUser.handle}?_t=${Date.now()}`;
}

async function loadData() {
  try {
    const res = await fetch('/api/user/data');
    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }
    const data = await res.json();
    currentUser = data.user;
    currentProfile = data.profile || {};
    currentLinks = data.links || [];

    // Header updates
    document.getElementById('userNameDisplay').textContent = currentUser.name;
    document.getElementById('badgeHandle').textContent = `/${currentUser.handle}`;
    document.getElementById('liveLinkBadge').href = `/${currentUser.handle}`;

    // Profile inputs
    document.getElementById('profName').value = currentUser.name || '';
    document.getElementById('profAvatar').value = currentProfile.avatar || '';
    document.getElementById('profBio').value = currentProfile.bio || '';

    // Themes
    selectedTheme = currentProfile.theme || 'lavender';
    document.querySelectorAll('.theme-pill').forEach(pill => {
      pill.classList.toggle('active', pill.dataset.theme === selectedTheme);
    });

    // Socials
    let socials = {};
    try { socials = JSON.parse(currentProfile.socials || '{}'); } catch {}
    document.getElementById('socInstagram').value = socials.instagram || '';
    document.getElementById('socYoutube').value = socials.youtube || '';
    document.getElementById('socTiktok').value = socials.tiktok || '';
    document.getElementById('socTwitter').value = socials.twitter || '';
    document.getElementById('socLinkedin').value = socials.linkedin || '';
    document.getElementById('socWebsite').value = socials.website || '';
    document.getElementById('socEmail').value = socials.email || '';

    renderLinks();
    refreshPreview();
  } catch (err) {
    console.error('Error loading dashboard data:', err);
  }
}

// Render Links
function renderLinks() {
  const container = document.getElementById('linksList');
  if (!currentLinks.length) {
    container.innerHTML = '<div style="text-align:center;padding:24px;color:#94a3b8;font-size:14px;">Hələ heç bir link əlavə etməmisiniz. Yuxarıdakı düymə ilə ilk linkinizi əlavə edin!</div>';
    return;
  }

  container.innerHTML = currentLinks.map(l => {
    const isGrid = l.layout === 'THUMBNAIL_GRID_2';
    const iconDisplay = isGrid && l.thumbnail ? `<img src="${escapeStr(l.thumbnail)}" style="width:36px;height:36px;border-radius:8px;object-fit:cover;">` : (l.icon || '🔗');
    const layoutTag = isGrid ? '<span style="font-size:11px;background:#e0f2fe;color:#0284c7;padding:2px 6px;border-radius:4px;font-weight:600;margin-left:6px;">Qrid</span>' : '';

    return `
    <div class="dash-link-card" data-id="${l.id}">
      <div class="dash-link-left">
        <div class="dash-link-icon">${iconDisplay}</div>
        <div class="dash-link-info">
          <div class="dash-link-title">${escapeStr(l.title || 'Şəkilli Link')} ${layoutTag}</div>
          <div class="dash-link-url">${escapeStr(l.url)}</div>
        </div>
      </div>
      <div class="dash-link-actions">
        <button class="icon-btn" onclick="toggleLinkActive(${l.id}, ${l.active ? 0 : 1})" title="${l.active ? 'Deaktiv et' : 'Aktiv et'}">
          ${l.active ? '🟢 Aktiv' : '⚪ Qeyri-aktiv'}
        </button>
        <button class="icon-btn" onclick="editLink(${l.id})" title="Redaktə et">✏️</button>
        <button class="icon-btn delete" onclick="deleteLink(${l.id})" title="Sil">🗑️</button>
      </div>
    </div>
  `;
  }).join('');
}

function escapeStr(s) {
  if (!s) return '';
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Theme Selector
document.getElementById('themeOptions').addEventListener('click', (e) => {
  const pill = e.target.closest('.theme-pill');
  if (!pill) return;
  document.querySelectorAll('.theme-pill').forEach(p => p.classList.remove('active'));
  pill.classList.add('active');
  selectedTheme = pill.dataset.theme;
});

// Save Profile
document.getElementById('profileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const saveBtn = document.getElementById('saveProfileBtn');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saxlanılır...';

  const payload = {
    name: document.getElementById('profName').value.trim(),
    avatar: document.getElementById('profAvatar').value.trim(),
    bio: document.getElementById('profBio').value.trim(),
    theme: selectedTheme,
    socials: {
      instagram: document.getElementById('socInstagram').value.trim(),
      youtube: document.getElementById('socYoutube').value.trim(),
      tiktok: document.getElementById('socTiktok').value.trim(),
      twitter: document.getElementById('socTwitter').value.trim(),
      linkedin: document.getElementById('socLinkedin').value.trim(),
      website: document.getElementById('socWebsite').value.trim(),
      email: document.getElementById('socEmail').value.trim()
    }
  };

  try {
    const res = await fetch('/api/user/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('Saxlama zamanı xəta baş verdi');
    showToast('Profil uğurla yeniləndi!');
    currentUser.name = payload.name;
    document.getElementById('userNameDisplay').textContent = currentUser.name;
    refreshPreview();
  } catch (err) {
    alert(err.message);
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Dəyişiklikləri yadda saxla';
  }
});

// Modal Logic
const modal = document.getElementById('linkModal');
const linkForm = document.getElementById('linkForm');
const linkLayout = document.getElementById('linkLayout');
const thumbUrlGroup = document.getElementById('thumbUrlGroup');

linkLayout.addEventListener('change', () => {
  thumbUrlGroup.style.display = (linkLayout.value === 'THUMBNAIL_GRID_2') ? 'block' : 'none';
});

document.getElementById('openAddModalBtn').onclick = () => {
  document.getElementById('modalHeading').textContent = 'Yeni Link Əlavə Et';
  document.getElementById('editLinkId').value = '';
  document.getElementById('linkLayout').value = 'BUTTON';
  document.getElementById('linkThumbnail').value = '';
  thumbUrlGroup.style.display = 'none';
  document.getElementById('linkTitle').value = '';
  document.getElementById('linkUrl').value = '';
  document.getElementById('linkIcon').value = '🔗';
  modal.style.display = 'flex';
};

const closeModal = () => { modal.style.display = 'none'; };
document.getElementById('closeModalBtn').onclick = closeModal;
document.getElementById('cancelModalBtn').onclick = closeModal;
modal.onclick = (e) => { if (e.target === modal) closeModal(); };

// Save Link (Create or Update)
linkForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editLinkId').value;
  const payload = {
    title: document.getElementById('linkTitle').value.trim(),
    url: document.getElementById('linkUrl').value.trim(),
    icon: document.getElementById('linkIcon').value.trim() || '🔗',
    layout: document.getElementById('linkLayout').value,
    thumbnail: document.getElementById('linkThumbnail').value.trim()
  };

  const isEdit = Boolean(id);
  const endpoint = isEdit ? `/api/user/links/${id}` : '/api/user/links';
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const res = await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('Link saxlanılmadı.');

    closeModal();
    showToast(isEdit ? 'Link yeniləndi!' : 'Yeni link əlavə edildi!');
    await reloadLinks();
    refreshPreview();
  } catch (err) {
    alert(err.message);
  }
});

window.editLink = (id) => {
  const link = currentLinks.find(l => l.id === id);
  if (!link) return;
  document.getElementById('modalHeading').textContent = 'Linki Redaktə Et';
  document.getElementById('editLinkId').value = link.id;
  document.getElementById('linkLayout').value = link.layout || 'BUTTON';
  document.getElementById('linkThumbnail').value = link.thumbnail || '';
  thumbUrlGroup.style.display = (link.layout === 'THUMBNAIL_GRID_2') ? 'block' : 'none';
  document.getElementById('linkTitle').value = link.title || '';
  document.getElementById('linkUrl').value = link.url || '';
  document.getElementById('linkIcon').value = link.icon || '🔗';
  modal.style.display = 'flex';
};

window.toggleLinkActive = async (id, nextState) => {
  try {
    await fetch(`/api/user/links/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: nextState })
    });
    await reloadLinks();
    refreshPreview();
  } catch (err) {
    alert(err.message);
  }
};

window.deleteLink = async (id) => {
  if (!confirm('Bu linki silmək istədiyinizə əminsiniz?')) return;
  try {
    await fetch(`/api/user/links/${id}`, { method: 'DELETE' });
    showToast('Link silindi.');
    await reloadLinks();
    refreshPreview();
  } catch (err) {
    alert(err.message);
  }
};

async function reloadLinks() {
  const res = await fetch('/api/user/data');
  const data = await res.json();
  currentLinks = data.links || [];
  renderLinks();
}

// Copy URL Button
document.getElementById('copyUrlBtn').onclick = () => {
  if (!currentUser) return;
  const fullUrl = `${window.location.origin}/${currentUser.handle}`;
  navigator.clipboard.writeText(fullUrl).then(() => {
    showToast('Link buferə kopyalandı!');
  });
};

// Logout
document.getElementById('logoutBtn').onclick = async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/';
};

// Start
loadData();
