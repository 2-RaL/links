// Current State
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

// Tab navigation
document.querySelectorAll('.dash-tab').forEach(tabBtn => {
  tabBtn.addEventListener('click', () => {
    if (tabBtn.id === 'mobilePreviewTabBtn') {
      openMobilePreviewDrawer();
      return;
    }
    document.querySelectorAll('.dash-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    tabBtn.classList.add('active');
    const tabName = tabBtn.dataset.tab;
    const targetSection = document.getElementById(`tab-${tabName}`);
    if (targetSection) targetSection.classList.add('active');
  });
});

// Mobile Preview Drawer Toggle
function openMobilePreviewDrawer() {
  document.getElementById('previewPane').classList.add('active-drawer');
}
function closeMobilePreviewDrawer() {
  document.getElementById('previewPane').classList.remove('active-drawer');
}
document.getElementById('floatingPreviewBtn').onclick = openMobilePreviewDrawer;
document.getElementById('closeMobilePreviewBtn').onclick = closeMobilePreviewDrawer;

// Helper: Media Embed Parser
function getEmbedInfo(url) {
  if (!url) return null;
  const clean = url.trim();
  const yt = clean.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  if (yt && yt[1]) {
    return { type: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${yt[1]}` };
  }
  const sp = clean.match(/open\.spotify\.com\/(track|album|playlist|artist|episode|show)\/([a-zA-Z0-9]+)/);
  if (sp && sp[1] && sp[2]) {
    return { type: 'spotify', embedUrl: `https://open.spotify.com/embed/${sp[1]}/${sp[2]}` };
  }
  return null;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ==========================================================================
// Instant Real-Time Live Preview Engine (Client-Side Rendering)
// ==========================================================================
function updateLivePreview() {
  if (!currentUser) return;
  const iframe = document.getElementById('previewIframe');

  const displayName = escapeHtml(document.getElementById('profName').value.trim() || currentUser.name || 'Adınız');
  const handle = escapeHtml(currentUser.handle);
  const bio = escapeHtml(document.getElementById('profBio').value.trim() || '');
  const avatar = document.getElementById('profAvatar').value.trim() || currentProfile.avatar || '/assets/avatar-donika.parker.jpg';
  const theme = `theme-${selectedTheme}`;

  const radiusClass = `btn-radius-${selectedRadius}`;
  const styleClass = `btn-style-${selectedStyle}`;
  const fontClass = selectedFont !== 'default' ? `font-${selectedFont}` : '';

  // Custom background and colors
  let customInlineStyles = '';
  if (selectedBgMode === 'color') {
    const col = document.getElementById('customBgColorText').value.trim();
    if (col) customInlineStyles += `background: ${col} !important;`;
  } else if (selectedBgMode === 'gradient') {
    const grad = document.getElementById('customGradientCode').value.trim();
    if (grad) customInlineStyles += `background: ${grad} !important;`;
  } else if (selectedBgMode === 'image') {
    const imgUrl = document.getElementById('customBgImage').value.trim();
    if (imgUrl) customInlineStyles += `background: url('${imgUrl}') center/cover no-repeat fixed !important;`;
  }

  const customText = document.getElementById('customTextColorText').value.trim();
  if (customText) {
    customInlineStyles += `--primary: ${customText}; --text-muted: ${customText}cc; color: ${customText} !important;`;
  }
  const customCard = document.getElementById('customCardBgText').value.trim();
  if (customCard) {
    customInlineStyles += `--card-bg: ${customCard};`;
  }

  // Social Icons
  const socials = {
    website: document.getElementById('socWebsite').value.trim(),
    instagram: document.getElementById('socInstagram').value.trim(),
    youtube: document.getElementById('socYoutube').value.trim(),
    tiktok: document.getElementById('socTiktok').value.trim(),
    twitter: document.getElementById('socTwitter').value.trim(),
    linkedin: document.getElementById('socLinkedin').value.trim(),
    email: document.getElementById('socEmail').value.trim()
  };

  const socialIcons = [];
  if (socials.website) socialIcons.push(`<a href="${escapeHtml(socials.website)}" target="_blank" class="social-btn" title="Website"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm7.93 9h-3.18a15.8 15.8 0 0 0-1.37-5.06A8 8 0 0 1 19.93 11zM12 4.07a14 14 0 0 1 1.9 6.93H10.1A14 14 0 0 1 12 4.07zM4.07 13h3.18a15.8 15.8 0 0 0 1.37 5.06A8 8 0 0 1 4.07 13zm3.18-2H4.07a8 8 0 0 1 4.55-5.06A15.8 15.8 0 0 0 7.25 11zm4.85 8.93A14 14 0 0 1 10.1 13h3.8a14 14 0 0 1-1.9 6.93zM14.62 18.06A15.8 15.8 0 0 0 16.75 13h3.18a8 8 0 0 1-5.31 5.06z"/></svg></a>`);
  if (socials.instagram) socialIcons.push(`<a href="${escapeHtml(socials.instagram)}" target="_blank" class="social-btn" title="Instagram"><svg viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg></a>`);
  if (socials.youtube) socialIcons.push(`<a href="${escapeHtml(socials.youtube)}" target="_blank" class="social-btn" title="YouTube"><svg viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg></a>`);
  if (socials.tiktok) socialIcons.push(`<a href="${escapeHtml(socials.tiktok)}" target="_blank" class="social-btn" title="TikTok"><svg viewBox="0 0 24 24"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-1.01v8.83c-.02 2.17-.79 4.31-2.22 5.92-1.87 2.11-4.73 3.25-7.55 2.94-3.14-.35-5.91-2.47-7.05-5.41-1.15-2.95-.56-6.39 1.49-8.77 1.76-2.05 4.41-3.17 7.09-2.96v4.18c-1.54-.15-3.1.48-3.96 1.76-.87 1.28-.85 3.01.05 4.27.89 1.26 2.47 1.9 4 1.62 1.35-.25 2.4-1.39 2.5-2.76.04-1.37.01-2.74.01-4.11V.02h3.3z"/></svg></a>`);
  if (socials.twitter) socialIcons.push(`<a href="${escapeHtml(socials.twitter)}" target="_blank" class="social-btn" title="X / Twitter"><svg viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></a>`);
  if (socials.linkedin) socialIcons.push(`<a href="${escapeHtml(socials.linkedin)}" target="_blank" class="social-btn" title="LinkedIn"><svg viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg></a>`);
  if (socials.email) socialIcons.push(`<a href="mailto:${escapeHtml(socials.email)}" class="social-btn" title="Email"><svg viewBox="0 0 24 24"><path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/></svg></a>`);

  // Active Modules Rendering
  const activeLinks = currentLinks.filter(l => l.active !== 0);
  const blocksHtml = [];
  let gridBuffer = [];

  function flushGrid() {
    if (gridBuffer.length) {
      blocksHtml.push(`
        <div class="modules-grid-2">
          ${gridBuffer.map(l => {
            const img = l.image_url || l.thumbnail || '/assets/iiamj-post1.png';
            return `
              <a href="${escapeHtml(l.url || '#')}" target="_blank" rel="noopener" class="grid-card">
                <div class="grid-img-wrap">
                  <img src="${escapeHtml(img)}" alt="${escapeHtml(l.title || 'Image Link')}" class="grid-img">
                </div>
                ${l.title ? `<div class="grid-card-caption">${escapeHtml(l.title)}</div>` : ''}
              </a>
            `;
          }).join('')}
        </div>
      `);
      gridBuffer = [];
    }
  }

  for (const l of activeLinks) {
    const isGrid = (l.grid_size === 2 || l.layout === 'THUMBNAIL_GRID_2');
    if (isGrid) {
      gridBuffer.push(l);
      continue;
    }
    flushGrid();

    const type = l.type || 'link';

    if (type === 'divider') {
      blocksHtml.push(`
        <div class="module-divider">
          ${l.title ? `<span class="divider-text">${escapeHtml(l.title)}</span>` : '<hr class="divider-line">'}
        </div>
      `);
    } else if (type === 'text') {
      blocksHtml.push(`
        <div class="module-text-block">
          ${l.title ? `<h3 class="text-block-heading">${escapeHtml(l.title)}</h3>` : ''}
          ${l.description ? `<div class="text-block-content">${escapeHtml(l.description)}</div>` : ''}
        </div>
      `);
    } else if (type === 'banner') {
      const bannerImg = l.image_url || l.thumbnail || '';
      blocksHtml.push(`
        <div class="module-image-banner">
          ${l.url ? `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener">` : ''}
            ${bannerImg ? `<img src="${escapeHtml(bannerImg)}" alt="${escapeHtml(l.title || 'Banner')}" class="banner-img">` : ''}
            ${l.title ? `<div class="banner-caption">${escapeHtml(l.title)}</div>` : ''}
          ${l.url ? `</a>` : ''}
        </div>
      `);
    } else if (type === 'embed') {
      const embedInfo = getEmbedInfo(l.url);
      if (embedInfo) {
        if (embedInfo.type === 'youtube') {
          blocksHtml.push(`
            <div class="module-embed-block">
              ${l.title ? `<div class="embed-title">${escapeHtml(l.title)}</div>` : ''}
              <div class="embed-wrapper video-16-9">
                <iframe src="${escapeHtml(embedInfo.embedUrl)}" title="${escapeHtml(l.title || 'Video')}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
              </div>
            </div>
          `);
        } else if (embedInfo.type === 'spotify') {
          blocksHtml.push(`
            <div class="module-embed-block">
              ${l.title ? `<div class="embed-title">${escapeHtml(l.title)}</div>` : ''}
              <div class="embed-wrapper spotify-embed">
                <iframe src="${escapeHtml(embedInfo.embedUrl)}" width="100%" height="152" frameborder="0" allowtransparency="true" allow="encrypted-media"></iframe>
              </div>
            </div>
          `);
        }
      } else {
        blocksHtml.push(`
          <a href="${escapeHtml(l.url || '#')}" target="_blank" rel="noopener" class="link-card">
            <div class="link-card-content">
              <span class="link-icon">🎬</span>
              <div><div class="link-title">${escapeHtml(l.title || l.url)}</div></div>
            </div>
            <span class="link-arrow">→</span>
          </a>
        `);
      }
    } else if (type === 'card' || ((l.image_url || l.thumbnail) && l.description)) {
      const thumb = l.image_url || l.thumbnail;
      blocksHtml.push(`
        <a href="${escapeHtml(l.url || '#')}" target="_blank" rel="noopener" class="module-card-item">
          ${thumb ? `
            <div class="card-thumb-wrap">
              <img src="${escapeHtml(thumb)}" alt="${escapeHtml(l.title)}" class="card-thumb-img">
            </div>
          ` : ''}
          <div class="card-info">
            <div class="card-title">${escapeHtml(l.title || 'Keçid')}</div>
            ${l.description ? `<div class="card-desc">${escapeHtml(l.description)}</div>` : ''}
          </div>
          <span class="link-arrow">→</span>
        </a>
      `);
    } else {
      blocksHtml.push(`
        <a href="${escapeHtml(l.url || '#')}" target="_blank" rel="noopener" class="link-card">
          <div class="link-card-content">
            <span class="link-icon">${escapeHtml(l.icon || '🔗')}</span>
            <div>
              <div class="link-title">${escapeHtml(l.title || 'Keçid')}</div>
            </div>
          </div>
          <span class="link-arrow">→</span>
        </a>
      `);
    }
  }
  flushGrid();

  const linksHtml = blocksHtml.join('');

  // Generate Complete Preview Document
  const previewDocHtml = `<!doctype html>
<html lang="az">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <base target="_blank">
  <link rel="stylesheet" href="/profile.css">
  <style>
    body.is-preview-mode { padding: 0; margin: 0; min-height: 100vh; }
    body.is-preview-mode .top-bar { display: none !important; }
    body.is-preview-mode .profile-container { padding-top: 18px; min-height: 100vh; }
  </style>
</head>
<body class="${theme} ${radiusClass} ${styleClass} ${fontClass} is-preview-mode" ${customInlineStyles ? `style="${customInlineStyles}"` : ''}>
  <main class="profile-container preview-container">
    <div class="avatar-wrapper">
      <img src="${escapeHtml(avatar)}" alt="${displayName}" class="avatar-img" onerror="this.src='/assets/avatar-donika.parker.jpg'">
      <span class="verified-badge" title="Verified Creator">✓</span>
    </div>

    <h1 class="profile-name">${displayName}</h1>
    <div class="profile-handle">@${handle}</div>

    ${bio ? `<p class="profile-bio">${bio}</p>` : ''}

    ${socialIcons.length ? `<div class="social-links">${socialIcons.join('')}</div>` : ''}

    <div class="links-list">
      ${linksHtml || '<div style="padding: 24px; color: var(--text-muted); font-size: 14px; text-align:center;">Hələ heç bir modul əlavə edilməyib.</div>'}
    </div>

    <div class="footer-banner">
      <a href="/#claim" class="made-with-pill" target="_blank">
        <span>⚡ Liinks ilə yaradılıb</span>
      </a>
    </div>
  </main>
</body>
</html>`;

  // Render instantly using srcdoc (zero network lag, 100% reliable)
  iframe.srcdoc = previewDocHtml;
}

// ==========================================================================
// Dashboard Data Loader
// ==========================================================================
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
    document.getElementById('badgeHandle').textContent = `links.wwa.az/@${currentUser.handle}`;
    document.getElementById('openNewTabBtn').href = `/${currentUser.handle}`;
    document.getElementById('previewExtBtn').href = `/${currentUser.handle}`;
    
    if (currentProfile.avatar) {
      document.getElementById('headerUserAvatar').src = currentProfile.avatar;
      document.getElementById('profAvatarPreview').src = currentProfile.avatar;
    }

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
    updateLivePreview();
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
  updateLivePreview();
}

document.querySelectorAll('.bg-mode-btn').forEach(btn => {
  btn.addEventListener('click', () => switchBgMode(btn.dataset.bgmode));
});

// Real-Time Keystroke Listeners for Inputs
['profName', 'profBio', 'profAvatar'].forEach(id => {
  document.getElementById(id).addEventListener('input', () => {
    if (id === 'profAvatar') {
      const av = document.getElementById(id).value.trim();
      if (av) {
        document.getElementById('profAvatarPreview').src = av;
        document.getElementById('headerUserAvatar').src = av;
      }
    }
    updateLivePreview();
  });
});

['socInstagram', 'socYoutube', 'socTiktok', 'socTwitter', 'socLinkedin', 'socWebsite', 'socEmail'].forEach(id => {
  document.getElementById(id).addEventListener('input', updateLivePreview);
});

// Color Pickers & Synced inputs
document.getElementById('customBgColor').addEventListener('input', (e) => {
  document.getElementById('customBgColorText').value = e.target.value;
  updateLivePreview();
});
document.getElementById('customBgColorText').addEventListener('input', (e) => {
  document.getElementById('customBgColor').value = e.target.value;
  updateLivePreview();
});
window.setSolidColor = (hex) => {
  document.getElementById('customBgColor').value = hex;
  document.getElementById('customBgColorText').value = hex;
  updateLivePreview();
};

document.getElementById('customGradientCode').addEventListener('input', updateLivePreview);
document.getElementById('customBgImage').addEventListener('input', updateLivePreview);

document.getElementById('customTextColor').addEventListener('input', (e) => {
  document.getElementById('customTextColorText').value = e.target.value;
  updateLivePreview();
});
document.getElementById('customTextColorText').addEventListener('input', (e) => {
  document.getElementById('customTextColor').value = e.target.value;
  updateLivePreview();
});
document.getElementById('customCardBg').addEventListener('input', (e) => {
  document.getElementById('customCardBgText').value = e.target.value;
  updateLivePreview();
});
document.getElementById('customCardBgText').addEventListener('input', (e) => {
  document.getElementById('customCardBg').value = e.target.value;
  updateLivePreview();
});

// Gradient Presets
document.querySelectorAll('.gradient-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.gradient-card').forEach(c => c.classList.remove('active'));
    card.classList.add('active');
    document.getElementById('customGradientCode').value = card.dataset.gradient;
    updateLivePreview();
  });
});

// Radius, Style, Font Buttons with Immediate Live Update
document.querySelectorAll('[data-radius]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-radius]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedRadius = btn.dataset.radius;
    updateLivePreview();
  });
});

document.querySelectorAll('[data-style]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-style]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedStyle = btn.dataset.style;
    updateLivePreview();
  });
});

document.querySelectorAll('[data-font]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-font]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedFont = btn.dataset.font;
    updateLivePreview();
  });
});

// Theme Selector with Immediate Live Update
document.getElementById('themeOptions').addEventListener('click', (e) => {
  const pill = e.target.closest('.theme-pill');
  if (!pill) return;
  document.querySelectorAll('.theme-pill').forEach(p => p.classList.remove('active'));
  pill.classList.add('active');
  selectedTheme = pill.dataset.theme;
  updateLivePreview();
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
    updateLivePreview();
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
    updateLivePreview();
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
  document.getElementById('moduleCountBadge').textContent = currentLinks.length;

  if (!currentLinks.length) {
    container.innerHTML = '<div style="text-align:center;padding:36px 16px;color:#94a3b8;font-size:14px;background:#fafafc;border-radius:16px;border:1px dashed #cbd5e1;">Hələ heç bir modul əlavə etməmisiniz. Yuxarıdakı kartlardan istifadə edərək ilk keçid, kart, mətn və ya videonuzu əlavə edin!</div>';
    return;
  }

  container.innerHTML = currentLinks.map((l, idx) => {
    const type = l.type || 'link';
    const isGrid = (l.grid_size === 2 || l.layout === 'THUMBNAIL_GRID_2');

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
      ? `<img src="${escapeHtml(img)}" alt="" onerror="this.onerror=null;this.src='/assets/iiamj-post1.png';">`
      : (l.icon || defaultIcon);

    const titleDisplay = escapeHtml(l.title || (type === 'divider' ? 'Ayırıcı Xətt' : l.url || 'Modul'));
    const urlDisplay = l.url ? escapeHtml(l.url) : (l.description ? escapeHtml(l.description) : '');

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

// Reorder Modules
window.moveModuleUp = async (idx) => {
  if (idx <= 0) return;
  const temp = currentLinks[idx];
  currentLinks[idx] = currentLinks[idx - 1];
  currentLinks[idx - 1] = temp;
  renderLinks();
  updateLivePreview();
  await syncOrder();
};

window.moveModuleDown = async (idx) => {
  if (idx >= currentLinks.length - 1) return;
  const temp = currentLinks[idx];
  currentLinks[idx] = currentLinks[idx + 1];
  currentLinks[idx + 1] = temp;
  renderLinks();
  updateLivePreview();
  await syncOrder();
};

async function syncOrder() {
  try {
    await fetch('/api/user/links/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order: currentLinks.map(l => l.id) })
    });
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

window.openCreateModal = (type = 'link', isGrid = false) => {
  document.getElementById('modalHeading').textContent = 'Yeni Modul Əlavə Et';
  document.getElementById('editModuleId').value = '';
  moduleTypeSelect.value = type;
  document.getElementById('moduleTitle').value = '';
  document.getElementById('moduleUrl').value = '';
  document.getElementById('moduleDesc').value = '';
  document.getElementById('moduleImage').value = '';
  document.getElementById('moduleIcon').value = '🔗';
  document.getElementById('moduleGridCheck').checked = isGrid;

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
    updateLivePreview();
  } catch (err) {
    alert(err.message);
  }
});

// Toggle Active
window.toggleLinkActive = async (id, nextState) => {
  try {
    // Instant local update
    const targetLink = currentLinks.find(l => l.id === id);
    if (targetLink) targetLink.active = nextState;
    renderLinks();
    updateLivePreview();

    await fetch(`/api/user/links/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: nextState })
    });
  } catch (err) {
    alert(err.message);
  }
};

// Delete Module
window.deleteLink = async (id) => {
  if (!confirm('Bu modulu silmək istədiyinizə əminsiniz?')) return;
  try {
    currentLinks = currentLinks.filter(l => l.id !== id);
    renderLinks();
    updateLivePreview();

    await fetch(`/api/user/links/${id}`, { method: 'DELETE' });
    showToast('Modul silindi.');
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
  updateLivePreview();
  showToast('Önizləmə yeniləndi!');
};

// Copy URL Button & Live Pill Click
function copyHandleLink() {
  if (!currentUser) return;
  const fullUrl = `${window.location.origin}/${currentUser.handle}`;
  navigator.clipboard.writeText(fullUrl).then(() => {
    showToast('Canlı link kopyalandı!');
  });
}
document.getElementById('copyUrlBtn').onclick = copyHandleLink;
document.getElementById('liveLinkPill').onclick = copyHandleLink;

// Logout Button
document.getElementById('logoutBtn').onclick = async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/';
};

// Initial load
loadData();
