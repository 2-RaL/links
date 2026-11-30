let currentUser = null;
let currentProfile = {};
let currentLinks = [];
let currentDesign = {};

let selectedTheme = 'lavender';
let selectedBgMode = 'theme'; // 'theme' | 'color' | 'gradient' | 'image'
let selectedRadius = 'rounded'; // 'pill' | 'rounded' | 'square'
let selectedStyle = 'solid'; // 'solid' | 'outline' | 'shadow'
let selectedFont = 'default'; // 'default' | 'serif' | 'display' | 'mono'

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

// Tab navigation
document.querySelectorAll('.dash-tab').forEach(tabBtn => {
  tabBtn.addEventListener('click', () => {
    document.querySelectorAll('.dash-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    tabBtn.classList.add('active');
    const tabName = tabBtn.dataset.tab;
    const targetSection = document.getElementById(`tab-${tabName}`);
    if (targetSection) targetSection.classList.add('active');
  });
});

// Load Dashboard Data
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

    // Parse design JSON
    try {
      currentDesign = JSON.parse(currentProfile.design || '{}');
    } catch {
      currentDesign = {};
    }

    // Header updates
    document.getElementById('userNameDisplay').textContent = currentUser.name;
    document.getElementById('badgeHandle').textContent = `/${currentUser.handle}`;
    document.getElementById('liveLinkBadge').href = `/${currentUser.handle}`;
    document.getElementById('openNewTabBtn').href = `/${currentUser.handle}`;

    // Profile Tab Inputs
    document.getElementById('profName').value = currentUser.name || '';
    document.getElementById('profAvatar').value = currentProfile.avatar || '';
    document.getElementById('profBio').value = currentProfile.bio || '';

    let socials = {};
    try { socials = JSON.parse(currentProfile.socials || '{}'); } catch {}
    document.getElementById('socInstagram').value = socials.instagram || '';
    document.getElementById('socYoutube').value = socials.youtube || '';
    document.getElementById('socTiktok').value = socials.tiktok || '';
    document.getElementById('socTwitter').value = socials.twitter || '';
    document.getElementById('socLinkedin').value = socials.linkedin || '';
    document.getElementById('socWebsite').value = socials.website || '';
    document.getElementById('socEmail').value = socials.email || '';

    // Design Tab Inputs
    selectedTheme = currentProfile.theme || 'lavender';
    document.querySelectorAll('.theme-pill').forEach(pill => {
      pill.classList.toggle('active', pill.dataset.theme === selectedTheme);
    });

    selectedBgMode = currentDesign.bgType || 'theme';
    switchBgMode(selectedBgMode);

    if (currentDesign.bgColor) {
      document.getElementById('customBgColor').value = currentDesign.bgColor;
      document.getElementById('customBgColorText').value = currentDesign.bgColor;
    }
    if (currentDesign.bgGradient) {
      document.getElementById('customGradientCode').value = currentDesign.bgGradient;
    }
    if (currentDesign.bgImage) {
      document.getElementById('customBgImage').value = currentDesign.bgImage;
    }

    selectedRadius = currentDesign.btnRadius || 'rounded';
    document.querySelectorAll('[data-radius]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.radius === selectedRadius);
    });

    selectedStyle = currentDesign.btnStyle || 'solid';
    document.querySelectorAll('[data-style]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.style === selectedStyle);
    });

    selectedFont = currentDesign.fontFamily || 'default';
    document.querySelectorAll('[data-font]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.font === selectedFont);
    });

    if (currentDesign.customTextColor) {
      document.getElementById('customTextColor').value = currentDesign.customTextColor;
      document.getElementById('customTextColorText').value = currentDesign.customTextColor;
    }
    if (currentDesign.customCardBg) {
      document.getElementById('customCardBg').value = currentDesign.customCardBg;
      document.getElementById('customCardBgText').value = currentDesign.customCardBg;
    }

    renderLinks();
    refreshPreview();
  } catch (err) {
    console.error('Error loading dashboard data:', err);
  }
}

// Background Mode Tab Switcher
function switchBgMode(mode) {
  selectedBgMode = mode;
  document.querySelectorAll('.bg-mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.bgmode === mode);
  });
  document.getElementById('bgPanelTheme').style.display = (mode === 'theme') ? 'block' : 'none';
  document.getElementById('bgPanelColor').style.display = (mode === 'color') ? 'block' : 'none';
  document.getElementById('bgPanelGradient').style.display = (mode === 'gradient') ? 'block' : 'none';
  document.getElementById('bgPanelImage').style.display = (mode === 'image') ? 'block' : 'none';
}

document.querySelectorAll('.bg-mode-btn').forEach(btn => {
  btn.addEventListener('click', () => switchBgMode(btn.dataset.bgmode));
});

// Color Picker Sync
document.getElementById('customBgColor').addEventListener('input', (e) => {
  document.getElementById('customBgColorText').value = e.target.value;
});
document.getElementById('customBgColorText').addEventListener('input', (e) => {
  document.getElementById('customBgColor').value = e.target.value;
});
window.setSolidColor = (hex) => {
  document.getElementById('customBgColor').value = hex;
  document.getElementById('customBgColorText').value = hex;
};

// Text & Card Colors Sync
document.getElementById('customTextColor').addEventListener('input', (e) => {
  document.getElementById('customTextColorText').value = e.target.value;
});
document.getElementById('customTextColorText').addEventListener('input', (e) => {
  document.getElementById('customTextColor').value = e.target.value;
});
document.getElementById('customCardBg').addEventListener('input', (e) => {
  document.getElementById('customCardBgText').value = e.target.value;
});
document.getElementById('customCardBgText').addEventListener('input', (e) => {
  document.getElementById('customCardBg').value = e.target.value;
});

// Gradient presets
document.querySelectorAll('.gradient-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.gradient-card').forEach(c => c.classList.remove('active'));
    card.classList.add('active');
    document.getElementById('customGradientCode').value = card.dataset.gradient;
  });
});

// Option Pills (Radius, Style, Font)
document.querySelectorAll('[data-radius]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-radius]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedRadius = btn.dataset.radius;
  });
});

document.querySelectorAll('[data-style]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-style]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedStyle = btn.dataset.style;
  });
});

document.querySelectorAll('[data-font]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-font]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedFont = btn.dataset.font;
  });
});

// Theme Selector
document.getElementById('themeOptions').addEventListener('click', (e) => {
  const pill = e.target.closest('.theme-pill');
  if (!pill) return;
  document.querySelectorAll('.theme-pill').forEach(p => p.classList.remove('active'));
  pill.classList.add('active');
  selectedTheme = pill.dataset.theme;
});

// Save Design Form
document.getElementById('designForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const saveBtn = document.getElementById('saveDesignBtn');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saxlanılır...';

  const designPayload = {
    bgType: selectedBgMode,
    bgColor: document.getElementById('customBgColorText').value.trim(),
    bgGradient: document.getElementById('customGradientCode').value.trim(),
    bgImage: document.getElementById('customBgImage').value.trim(),
    btnRadius: selectedRadius,
    btnStyle: selectedStyle,
    fontFamily: selectedFont,
    customTextColor: document.getElementById('customTextColorText').value.trim(),
    customCardBg: document.getElementById('customCardBgText').value.trim()
  };

  try {
    const res = await fetch('/api/user/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        theme: selectedTheme,
        design: designPayload
      })
    });
    if (!res.ok) throw new Error('Dizayn saxlanılmadı.');
    showToast('Dizayn uğurla yadda saxlanıldı!');
    currentDesign = designPayload;
    refreshPreview();
  } catch (err) {
    alert(err.message);
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = '💾 Dizaynı yadda saxla';
  }
});

// Save Profile Form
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
    if (!res.ok) throw new Error('Profil saxlanılmadı.');
    showToast('Profil uğurla yeniləndi!');
    currentUser.name = payload.name;
    document.getElementById('userNameDisplay').textContent = currentUser.name;
    refreshPreview();
  } catch (err) {
    alert(err.message);
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = '💾 Profili yadda saxla';
  }
});

// Render Links / Modules List
function renderLinks() {
  const container = document.getElementById('linksList');
  if (!currentLinks.length) {
    container.innerHTML = '<div style="text-align:center;padding:32px 16px;color:#94a3b8;font-size:14px;background:#fafafc;border-radius:14px;border:1px dashed #cbd5e1;">Hələ heç bir modul əlavə etməmisiniz. Yuxarıdakı düymələrlə keçid, kart, mətn, şəkil və ya video əlavə edin!</div>';
    return;
  }

  container.innerHTML = currentLinks.map((l, idx) => {
    const type = l.type || 'link';
    const isGrid = (l.grid_size === 2 || l.layout === 'THUMBNAIL_GRID_2');

    // Badge styling & label
    let badgeClass = 'badge-link';
    let badgeLabel = 'Keçid';
    let defaultIcon = '🔗';

    if (type === 'card') {
      badgeClass = 'badge-card';
      badgeLabel = 'Şəkilli Kart';
      defaultIcon = '🖼️';
    } else if (type === 'text') {
      badgeClass = 'badge-text';
      badgeLabel = 'Mətn / Başlıq';
      defaultIcon = '✍️';
    } else if (type === 'banner') {
      badgeClass = 'badge-banner';
      badgeLabel = 'Banner';
      defaultIcon = '📸';
    } else if (type === 'embed') {
      badgeClass = 'badge-embed';
      badgeLabel = 'Media';
      defaultIcon = '🎬';
    } else if (type === 'divider') {
      badgeClass = 'badge-divider';
      badgeLabel = 'Ayırıcı';
      defaultIcon = '➖';
    }

    const img = l.image_url || l.thumbnail;
    const iconDisplay = img
      ? `<img src="${escapeStr(img)}" alt="" onerror="this.onerror=null;this.src='/assets/iiamj-post1.png';">`
      : (l.icon || defaultIcon);

    const titleDisplay = escapeStr(l.title || (type === 'divider' ? 'Xətt' : l.url || 'Modul'));
    const urlDisplay = l.url ? escapeStr(l.url) : (l.description ? escapeStr(l.description) : '');

    return `
      <div class="dash-link-card ${l.active ? '' : 'inactive'}" data-id="${l.id}">
        <div class="dash-link-left">
          <div class="dash-reorder-btns">
            <button class="reorder-btn" onclick="moveModuleUp(${idx})" ${idx === 0 ? 'disabled style="opacity:0.3;"' : ''} title="Yuxarı qaldır">▲</button>
            <button class="reorder-btn" onclick="moveModuleDown(${idx})" ${idx === currentLinks.length - 1 ? 'disabled style="opacity:0.3;"' : ''} title="Aşağı endir">▼</button>
          </div>
          <div class="dash-link-icon">${iconDisplay}</div>
          <div class="dash-link-info">
            <div class="dash-link-title-row">
              <span class="dash-link-title">${titleDisplay}</span>
              <span class="mod-badge ${badgeClass}">${badgeLabel}</span>
              ${isGrid ? '<span class="mod-badge badge-grid">2x Qrid</span>' : ''}
            </div>
            ${urlDisplay ? `<div class="dash-link-url">${urlDisplay}</div>` : ''}
          </div>
        </div>
        <div class="dash-link-actions">
          <button class="icon-btn" onclick="toggleLinkActive(${l.id}, ${l.active ? 0 : 1})" title="${l.active ? 'Deaktiv et' : 'Aktiv et'}">
            ${l.active ? '🟢 Aktiv' : '⚪ Qeyri-aktiv'}
          </button>
          <button class="icon-btn" onclick="editModule(${l.id})" title="Redaktə et">✏️</button>
          <button class="icon-btn delete" onclick="deleteLink(${l.id})" title="Sil">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

function escapeStr(s) {
  if (!s) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Reorder Modules
window.moveModuleUp = async (idx) => {
  if (idx <= 0) return;
  const temp = currentLinks[idx];
  currentLinks[idx] = currentLinks[idx - 1];
  currentLinks[idx - 1] = temp;
  renderLinks();
  await syncOrder();
};

window.moveModuleDown = async (idx) => {
  if (idx >= currentLinks.length - 1) return;
  const temp = currentLinks[idx];
  currentLinks[idx] = currentLinks[idx + 1];
  currentLinks[idx + 1] = temp;
  renderLinks();
  await syncOrder();
};

async function syncOrder() {
  try {
    await fetch('/api/user/links/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order: currentLinks.map(l => l.id) })
    });
    refreshPreview();
  } catch (err) {
    console.error('Reorder error:', err);
  }
}

// Modal Form & Dynamic Fields Handling
const modal = document.getElementById('moduleModal');
const moduleForm = document.getElementById('moduleForm');
const moduleTypeSelect = document.getElementById('moduleTypeSelect');

const fGroupTitle = document.getElementById('fGroupTitle');
const fGroupUrl = document.getElementById('fGroupUrl');
const fGroupDesc = document.getElementById('fGroupDesc');
const fGroupImage = document.getElementById('fGroupImage');
const fGroupIcon = document.getElementById('fGroupIcon');
const fGroupGrid = document.getElementById('fGroupGrid');

const lblTitle = document.getElementById('lblTitle');
const lblUrl = document.getElementById('lblUrl');
const lblDesc = document.getElementById('lblDesc');
const lblImage = document.getElementById('lblImage');

function updateModalFieldsForType(type) {
  // Reset all visibility
  fGroupTitle.style.display = 'block';
  fGroupUrl.style.display = 'block';
  fGroupDesc.style.display = 'none';
  fGroupImage.style.display = 'none';
  fGroupIcon.style.display = 'none';
  fGroupGrid.style.display = 'none';
  document.getElementById('moduleUrl').required = false;

  if (type === 'link') {
    lblTitle.textContent = 'Başlıq';
    lblUrl.textContent = 'Keçid (URL)';
    fGroupIcon.style.display = 'block';
    document.getElementById('moduleUrl').required = true;
  } else if (type === 'card') {
    lblTitle.textContent = 'Kart Başlığı';
    lblUrl.textContent = 'Keçid (URL)';
    lblDesc.textContent = 'Açıqlama / Təsvir / Qiymət';
    lblImage.textContent = 'Şəkil URL-i (Kvadrat Thumbnail)';
    fGroupDesc.style.display = 'block';
    fGroupImage.style.display = 'block';
    fGroupGrid.style.display = 'block';
    document.getElementById('moduleUrl').required = true;
  } else if (type === 'text') {
    lblTitle.textContent = 'Bölmə Başlığı (İstəyə bağlı)';
    lblDesc.textContent = 'Mətn Məzmunu / Paraqraf';
    fGroupUrl.style.display = 'none';
    fGroupDesc.style.display = 'block';
  } else if (type === 'banner') {
    lblTitle.textContent = 'Afişa Üzərində Yazı / Başlıq (İstəyə bağlı)';
    lblUrl.textContent = 'Tıklanma Keçidi (İstəyə bağlı)';
    lblImage.textContent = 'Banner Şəkil URL-i';
    fGroupImage.style.display = 'block';
  } else if (type === 'embed') {
    lblTitle.textContent = 'Media Başlığı (İstəyə bağlı)';
    lblUrl.textContent = 'YouTube və ya Spotify Linki';
    document.getElementById('moduleUrl').required = true;
  } else if (type === 'divider') {
    lblTitle.textContent = 'Ayırıcı Üzərində Yazı (Boş saxlasanız təmiz xətt olar)';
    fGroupUrl.style.display = 'none';
  }
}

moduleTypeSelect.addEventListener('change', () => {
  updateModalFieldsForType(moduleTypeSelect.value);
});

window.openCreateModal = (type = 'link') => {
  document.getElementById('modalHeading').textContent = 'Yeni Modul Əlavə Et';
  document.getElementById('editModuleId').value = '';
  moduleTypeSelect.value = type;
  document.getElementById('moduleTitle').value = '';
  document.getElementById('moduleUrl').value = '';
  document.getElementById('moduleDesc').value = '';
  document.getElementById('moduleImage').value = '';
  document.getElementById('moduleIcon').value = '🔗';
  document.getElementById('moduleGridCheck').checked = false;

  updateModalFieldsForType(type);
  modal.style.display = 'flex';
};

window.editModule = (id) => {
  const mod = currentLinks.find(l => l.id === id);
  if (!mod) return;
  document.getElementById('modalHeading').textContent = 'Modulu Redaktə Et';
  document.getElementById('editModuleId').value = mod.id;
  
  const type = mod.type || 'link';
  moduleTypeSelect.value = type;
  document.getElementById('moduleTitle').value = mod.title || '';
  document.getElementById('moduleUrl').value = mod.url || '';
  document.getElementById('moduleDesc').value = mod.description || '';
  document.getElementById('moduleImage').value = mod.image_url || mod.thumbnail || '';
  document.getElementById('moduleIcon').value = mod.icon || '🔗';
  document.getElementById('moduleGridCheck').checked = (mod.grid_size === 2 || mod.layout === 'THUMBNAIL_GRID_2');

  updateModalFieldsForType(type);
  modal.style.display = 'flex';
};

const closeModal = () => { modal.style.display = 'none'; };
document.getElementById('closeModalBtn').onclick = closeModal;
document.getElementById('cancelModalBtn').onclick = closeModal;
modal.onclick = (e) => { if (e.target === modal) closeModal(); };

// Save Module (Create or Update)
moduleForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editModuleId').value;
  const type = moduleTypeSelect.value;
  const isGrid = document.getElementById('moduleGridCheck').checked;

  const payload = {
    type,
    title: document.getElementById('moduleTitle').value.trim(),
    url: document.getElementById('moduleUrl').value.trim(),
    description: document.getElementById('moduleDesc').value.trim(),
    image_url: document.getElementById('moduleImage').value.trim(),
    thumbnail: document.getElementById('moduleImage').value.trim(),
    icon: document.getElementById('moduleIcon').value.trim() || '🔗',
    layout: isGrid ? 'THUMBNAIL_GRID_2' : 'BUTTON',
    grid_size: isGrid ? 2 : 1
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
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Modul saxlanılmadı.');
    }

    closeModal();
    showToast(isEdit ? 'Modul yeniləndi!' : 'Yeni modul əlavə edildi!');
    await reloadLinks();
    refreshPreview();
  } catch (err) {
    alert(err.message);
  }
});

// Toggle Active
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

// Delete Module
window.deleteLink = async (id) => {
  if (!confirm('Bu modulu silmək istədiyinizə əminsiniz?')) return;
  try {
    await fetch(`/api/user/links/${id}`, { method: 'DELETE' });
    showToast('Modul silindi.');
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

// Refresh Preview Button
document.getElementById('refreshPreviewBtn').onclick = () => {
  refreshPreview();
  showToast('Önizləmə yeniləndi!');
};

// Copy URL Button
document.getElementById('copyUrlBtn').onclick = () => {
  if (!currentUser) return;
  const fullUrl = `${window.location.origin}/${currentUser.handle}`;
  navigator.clipboard.writeText(fullUrl).then(() => {
    showToast('Link buferə kopyalandı!');
  });
};

// Logout Button
document.getElementById('logoutBtn').onclick = async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/';
};

// Initial load
loadData();
