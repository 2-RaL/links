// Current State
let currentUser = null;
let currentProfile = {};
let currentLinks = [];
let currentDesign = {};

let selectedTheme = 'lavender';
let selectedBgMode = 'theme'; // 'theme' | 'color' | 'gradient' | 'image'
let selectedRadius = 'pill'; // 'pill' | 'rounded' | 'square'
let selectedStyle = 'solid'; // 'solid' | 'outline' | 'shadow'
let selectedFont = 'default'; // 'default' | 'serif' | 'display' | 'mono'

// History for Undo / Redo
const styleHistory = [];
let historyIndex = -1;

function pushStyleState() {
  const state = {
    theme: selectedTheme,
    bgMode: selectedBgMode,
    radius: selectedRadius,
    style: selectedStyle,
    font: selectedFont,
    bgColor: document.getElementById('customBgColorText')?.value || '',
    bgGradient: document.getElementById('customGradientCode')?.value || '',
    bgImage: document.getElementById('customBgImage')?.value || '',
    textColor: document.getElementById('customTextColorText')?.value || '',
    cardBg: document.getElementById('customCardBgText')?.value || ''
  };
  if (historyIndex < styleHistory.length - 1) {
    styleHistory.splice(historyIndex + 1);
  }
  styleHistory.push(state);
  historyIndex = styleHistory.length - 1;
}

window.undoStyleChange = () => {
  if (historyIndex > 0) {
    historyIndex--;
    applyStyleState(styleHistory[historyIndex]);
  }
};

window.redoStyleChange = () => {
  if (historyIndex < styleHistory.length - 1) {
    historyIndex++;
    applyStyleState(styleHistory[historyIndex]);
  }
};

window.resetStylesToDefault = () => {
  const defaultState = {
    theme: 'lavender',
    bgMode: 'theme',
    radius: 'pill',
    style: 'solid',
    font: 'default',
    bgColor: '',
    bgGradient: '',
    bgImage: '',
    textColor: '',
    cardBg: ''
  };
  applyStyleState(defaultState);
  pushHistoryState();
  showToast('Üslublar ilkin vəziyyətə qaytarıldı.');
};

function applyStyleState(s) {
  if (!s) return;
  selectedTheme = s.theme;
  selectedBgMode = s.bgMode;
  selectedRadius = s.radius;
  selectedStyle = s.style;
  selectedFont = s.font;

  document.querySelectorAll('.studio-theme-card').forEach(c => c.classList.toggle('active', c.dataset.theme === s.theme));
  document.querySelectorAll('[data-radius]').forEach(b => b.classList.toggle('active', b.dataset.radius === s.radius));
  document.querySelectorAll('[data-style]').forEach(b => b.classList.toggle('active', b.dataset.style === s.style));
  document.querySelectorAll('[data-font]').forEach(b => b.classList.toggle('active', b.dataset.font === s.font));

  switchBgMode(s.bgMode);
  if (document.getElementById('customBgColorText')) document.getElementById('customBgColorText').value = s.bgColor;
  if (document.getElementById('customGradientCode')) document.getElementById('customGradientCode').value = s.bgGradient;
  if (document.getElementById('customBgImage')) document.getElementById('customBgImage').value = s.bgImage;
  if (document.getElementById('customTextColorText')) document.getElementById('customTextColorText').value = s.textColor;
  if (document.getElementById('customCardBgText')) document.getElementById('customCardBgText').value = s.cardBg;

  updateLivePreview();
}

const toast = document.getElementById('toast');
function showToast(msg = 'Yadda saxlanıldı!') {
  if (!toast) return;
  toast.textContent = msg;
  toast.style.display = 'block';
  setTimeout(() => { toast.style.display = 'none'; }, 2600);
}

// Media Embed Parser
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
  if (!iframe) return;

  const displayName = escapeHtml(document.getElementById('profName')?.value.trim() || currentUser.name || 'Adınız');
  const handle = escapeHtml(currentUser.handle);
  const bio = escapeHtml(document.getElementById('profBio')?.value.trim() || '');
  const avatar = document.getElementById('profAvatar')?.value.trim() || currentProfile.avatar || '/assets/avatar-donika.parker.jpg';
  const theme = `theme-${selectedTheme}`;

  const radiusClass = `btn-radius-${selectedRadius}`;
  const styleClass = `btn-style-${selectedStyle}`;
  const fontClass = selectedFont !== 'default' ? `font-${selectedFont}` : '';

  // Custom background and colors
  let customInlineStyles = '';
  if (selectedBgMode === 'color') {
    const col = document.getElementById('customBgColorText')?.value.trim();
    if (col) customInlineStyles += `background: ${col} !important;`;
  } else if (selectedBgMode === 'gradient') {
    const grad = document.getElementById('customGradientCode')?.value.trim();
    if (grad) customInlineStyles += `background: ${grad} !important;`;
  } else if (selectedBgMode === 'image') {
    const imgUrl = document.getElementById('customBgImage')?.value.trim();
    if (imgUrl) customInlineStyles += `background: url('${imgUrl}') center/cover no-repeat fixed !important;`;
  }

  const customText = document.getElementById('customTextColorText')?.value.trim();
  if (customText) {
    customInlineStyles += `--primary: ${customText}; --text-muted: ${customText}cc; color: ${customText} !important;`;
  }
  const customCard = document.getElementById('customCardBgText')?.value.trim();
  if (customCard) {
    customInlineStyles += `--card-bg: ${customCard};`;
  }

  // Social Icons
  const socials = {
    website: document.getElementById('socWebsite')?.value.trim() || '',
    instagram: document.getElementById('socInstagram')?.value.trim() || '',
    youtube: document.getElementById('socYoutube')?.value.trim() || '',
    tiktok: document.getElementById('socTiktok')?.value.trim() || '',
    twitter: document.getElementById('socTwitter')?.value.trim() || '',
    linkedin: document.getElementById('socLinkedin')?.value.trim() || '',
    email: document.getElementById('socEmail')?.value.trim() || ''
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
    let extra = {};
    try {
      extra = typeof l.extra_data === 'string' ? JSON.parse(l.extra_data || '{}') : (l.extra_data || {});
    } catch {
      extra = {};
    }

    if (type === 'divider') {
      blocksHtml.push(`
        <div class="module-divider">
          ${l.title ? `<span class="divider-text">${escapeHtml(l.title)}</span>` : '<hr class="divider-line">'}
        </div>
      `);
    } else if (type === 'heading') {
      blocksHtml.push(`
        <div class="module-heading-block">
          <div class="heading-line-wrap">
            <div class="heading-line-left"></div>
            <div class="heading-block-title">${escapeHtml(l.title || '')}</div>
            <div class="heading-line-right"></div>
          </div>
          ${l.description ? `<div class="heading-block-desc">${escapeHtml(l.description)}</div>` : ''}
        </div>
      `);
    } else if (type === 'text') {
      blocksHtml.push(`
        <div class="module-text-block">
          ${l.title ? `<h3 class="text-block-heading">${escapeHtml(l.title)}</h3>` : ''}
          ${l.description ? `<div class="text-block-content">${escapeHtml(l.description)}</div>` : ''}
        </div>
      `);
    } else if (type === 'discount') {
      const discountCode = extra.code || l.url || 'PROMO';
      blocksHtml.push(`
        <div class="module-discount-box">
          <div class="discount-box-left">
            <span class="discount-box-icon">🏷️</span>
            <div class="discount-box-texts">
              <div class="discount-box-title">${escapeHtml(l.title || 'Endirim Kodu')}</div>
              ${l.description ? `<div class="discount-box-desc">${escapeHtml(l.description)}</div>` : ''}
            </div>
          </div>
          <button type="button" class="discount-copy-badge" onclick="copyDiscountCode(this, '${escapeHtml(discountCode)}', '${escapeHtml(l.url || '')}')">
            <span class="badge-code">${escapeHtml(discountCode)}</span>
            <span class="badge-action">Kopyala</span>
          </button>
        </div>
      `);
    } else if (type === 'email') {
      const emailAddr = (l.url || '').replace(/^mailto:/i, '');
      blocksHtml.push(`
        <a href="mailto:${escapeHtml(emailAddr)}" class="link-card module-email-card">
          <div class="link-card-content">
            <span class="link-icon">✉️</span>
            <div>
              <div class="link-title">${escapeHtml(l.title || 'Mənə email yazın')}</div>
              ${l.description ? `<div class="card-desc">${escapeHtml(l.description)}</div>` : ''}
            </div>
          </div>
          <span class="link-arrow">↗</span>
        </a>
      `);
    } else if (type === 'file') {
      blocksHtml.push(`
        <a href="${escapeHtml(l.url || '#')}" download target="_blank" rel="noopener" class="link-card module-file-card">
          <div class="link-card-content">
            <span class="link-icon">📄</span>
            <div>
              <div class="link-title">${escapeHtml(l.title || 'Faylı Yüklə')}</div>
              ${l.description ? `<div class="card-desc">${escapeHtml(l.description)}</div>` : ''}
            </div>
          </div>
          <span class="download-badge">Yüklə ⬇</span>
        </a>
      `);
    } else if (type === 'image') {
      const imgSrc = l.image_url || l.thumbnail || '/assets/avatar-donika.parker.jpg';
      blocksHtml.push(`
        <div class="module-image-card">
          ${l.url ? `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener" class="img-card-link">` : '<div class="img-card-link">'}
            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(l.title || 'Şəkil')}" class="img-card-src">
            ${l.title ? `<div class="img-card-caption">${escapeHtml(l.title)}</div>` : ''}
          ${l.url ? `</a>` : '</div>'}
        </div>
      `);
    } else if (type === 'audio') {
      const embedInfo = getEmbedInfo(l.url);
      blocksHtml.push(`
        <div class="module-audio-card">
          <div class="audio-card-title">🎵 ${escapeHtml(l.title || 'Audio / Pleylist')}</div>
          ${embedInfo && embedInfo.type === 'spotify' ? `
            <iframe src="${escapeHtml(embedInfo.embedUrl)}" width="100%" height="152" frameborder="0" allowtransparency="true" allow="encrypted-media"></iframe>
          ` : `
            <audio controls style="width: 100%; border-radius: 8px; margin-top: 6px;">
              <source src="${escapeHtml(l.url || '')}">
              Brauzeriniz bu audionu dəstəkləmir.
            </audio>
            ${l.description ? `<div style="font-size: 12px; color: var(--text-muted); margin-top: 6px;">${escapeHtml(l.description)}</div>` : ''}
          `}
        </div>
      `);
    } else if (type === 'video' || type === 'embed') {
      const embedInfo = getEmbedInfo(l.url);
      if (embedInfo && embedInfo.type === 'youtube') {
        blocksHtml.push(`
          <div class="module-embed-block">
            ${l.title ? `<div class="embed-title">🎬 ${escapeHtml(l.title)}</div>` : ''}
            <div class="embed-wrapper video-16-9">
              <iframe src="${escapeHtml(embedInfo.embedUrl)}" title="${escapeHtml(l.title || 'Video')}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
            </div>
          </div>
        `);
      } else if (embedInfo && embedInfo.type === 'spotify') {
        blocksHtml.push(`
          <div class="module-embed-block">
            ${l.title ? `<div class="embed-title">🎵 ${escapeHtml(l.title)}</div>` : ''}
            <div class="embed-wrapper spotify-embed">
              <iframe src="${escapeHtml(embedInfo.embedUrl)}" width="100%" height="152" frameborder="0" allowtransparency="true" allow="encrypted-media"></iframe>
            </div>
          </div>
        `);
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
    } else if (type === 'resume') {
      blocksHtml.push(`
        <div class="module-resume-card">
          <div class="resume-top">
            <div class="resume-role">${escapeHtml(l.title || 'Vəzifə')}</div>
            <span class="resume-badge">${escapeHtml(extra.period || 'Müddət')}</span>
          </div>
          <div class="resume-company">${escapeHtml(extra.company || l.url || 'Şirkət / Təşkilat')}</div>
          ${l.description ? `<div class="resume-desc">${escapeHtml(l.description)}</div>` : ''}
        </div>
      `);
    } else if (type === 'instagram') {
      const handleClean = (l.title || 'instagram').replace('@', '');
      const defaultPhotos = [
        l.image_url || '/assets/avatar-donika.parker.jpg',
        l.thumbnail || '/assets/avatar-katiedoble.jpg',
        '/assets/avatar-donika.parker.jpg'
      ];
      const photos = (extra.photos && Array.isArray(extra.photos) && extra.photos.length) ? extra.photos : defaultPhotos;
      blocksHtml.push(`
        <div class="module-instagram-sync">
          <div class="insta-header">
            <a href="${escapeHtml(l.url || `https://instagram.com/${handleClean}`)}" target="_blank" rel="noopener" class="insta-user">
              📷 @${escapeHtml(handleClean)}
            </a>
            <span class="insta-sync-pill">● Canlı Sinxron</span>
          </div>
          <div class="insta-grid-row">
            ${photos.slice(0, 3).map(src => `<img src="${escapeHtml(src)}" class="insta-photo" alt="Instagram Post">`).join('')}
          </div>
        </div>
      `);
    } else if (type === 'sticky_note') {
      blocksHtml.push(`
        <div class="module-sticky-note" style="background: ${escapeHtml(extra.bg_color || '#fef08a')};">
          <div class="sticky-tape"></div>
          <div class="sticky-title">${escapeHtml(l.title || 'Qeyd')}</div>
          ${l.description ? `<div class="sticky-desc">${escapeHtml(l.description)}</div>` : ''}
        </div>
      `);
    } else if (type === 'timeline') {
      const steps = (extra.steps && Array.isArray(extra.steps) && extra.steps.length)
        ? extra.steps
        : (l.description ? l.description.split('\n').filter(Boolean) : ['Başlanğıc', 'İnkişaf', 'Nəticə']);
      blocksHtml.push(`
        <div class="module-timeline-card">
          <div class="timeline-head">${escapeHtml(l.title || 'Yol Xəritəsi')}</div>
          <div class="timeline-steps-list">
            ${steps.map((st, i) => `
              <div class="timeline-step-item">
                <span class="timeline-step-num">${i + 1}</span>
                <span class="timeline-step-text">${escapeHtml(typeof st === 'string' ? st : (st.text || st.title || ''))}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `);
    } else if (type === 'quote') {
      blocksHtml.push(`
        <div class="module-quote-card">
          <span class="quote-symbol">“</span>
          <div class="quote-content">${escapeHtml(l.title || l.description || 'Sitat')}</div>
          ${(extra.author || l.description) ? `
            <div class="quote-author-line">
              — ${escapeHtml(extra.author || l.description)} ${extra.role ? `<span class="quote-role-text">(${escapeHtml(extra.role)})</span>` : ''}
            </div>
          ` : ''}
        </div>
      `);
    } else if (type === 'marquee') {
      const bannerText = l.title || l.description || 'XÜSUSİ ELAN';
      blocksHtml.push(`
        <div class="module-marquee-card">
          <div class="marquee-inner-track">
            <span>${escapeHtml(bannerText)}</span>
            <span>✦</span>
            <span>${escapeHtml(l.description || bannerText)}</span>
            <span>✦</span>
            <span>${escapeHtml(bannerText)}</span>
            <span>✦</span>
          </div>
        </div>
      `);
    } else if (type === 'form') {
      blocksHtml.push(`
        <div class="module-form-box">
          <div class="form-box-title">${escapeHtml(l.title || 'Əlaqə Formu')}</div>
          ${l.description ? `<div class="form-box-desc">${escapeHtml(l.description)}</div>` : ''}
          <form onsubmit="handleProfileFormSubmit(event, this)">
            <div class="form-box-fields">
              <input type="text" class="form-box-input" placeholder="Adınız və Soyadınız" required>
              <input type="email" class="form-box-input" placeholder="Email ünvanınız" required>
              <textarea class="form-box-textarea" rows="3" placeholder="Mesajınız və ya sorğunuz..." required></textarea>
              <button type="submit" class="form-box-btn">${escapeHtml(extra.btn_text || 'Göndər')}</button>
            </div>
          </form>
        </div>
      `);
    } else if (type === 'collect_emails') {
      blocksHtml.push(`
        <div class="module-email-capture-card">
          <div class="capture-title">${escapeHtml(l.title || 'Bülletenə Abunə Olun')}</div>
          ${l.description ? `<div class="capture-desc">${escapeHtml(l.description)}</div>` : ''}
          <form onsubmit="handleEmailCaptureSubmit(event, this)" class="capture-form-row">
            <input type="email" class="capture-input" placeholder="Emailinizi daxil edin..." required>
            <button type="submit" class="capture-btn">${escapeHtml(extra.btn_text || 'Abunə Ol')}</button>
          </form>
        </div>
      `);
    } else if (type === 'donate') {
      blocksHtml.push(`
        <div class="module-donate-card">
          <div class="donate-card-title">☕ ${escapeHtml(l.title || 'Dəstək Olun')}</div>
          ${l.description ? `<div class="donate-card-desc">${escapeHtml(l.description)}</div>` : ''}
          <div class="donate-btn-row">
            <a href="${escapeHtml(l.url || 'https://buymeacoffee.com')}" target="_blank" rel="noopener" class="donate-service-btn coffee">
              ☕ Buy Me a Coffee
            </a>
            ${extra.paypal ? `
              <a href="${escapeHtml(extra.paypal)}" target="_blank" rel="noopener" class="donate-service-btn paypal">
                PayPal
              </a>
            ` : ''}
          </div>
        </div>
      `);
    } else if (type === 'follow') {
      blocksHtml.push(`
        <div class="module-follow-card">
          <div class="follow-card-title">${escapeHtml(l.title || 'Bizi İzləyin')}</div>
          <div class="follow-badges-row">
            ${l.url ? `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener" class="follow-badge-item">İzlə ↗</a>` : ''}
            <a href="${escapeHtml(extra.instagram || l.url || '#')}" target="_blank" rel="noopener" class="follow-badge-item">Instagram</a>
            <a href="${escapeHtml(extra.tiktok || '#')}" target="_blank" rel="noopener" class="follow-badge-item">TikTok</a>
            <a href="${escapeHtml(extra.twitter || '#')}" target="_blank" rel="noopener" class="follow-badge-item">X (Twitter)</a>
          </div>
        </div>
      `);
    } else if (type === 'booking') {
      blocksHtml.push(`
        <div class="module-booking-card">
          <div class="booking-card-left">
            <span class="booking-cal-icon">📅</span>
            <div>
              <div class="booking-card-title">${escapeHtml(l.title || 'Görüş Təyin Et')}</div>
              ${l.description ? `<div class="booking-card-desc">${escapeHtml(l.description)}</div>` : ''}
            </div>
          </div>
          <a href="${escapeHtml(l.url || '#')}" target="_blank" rel="noopener" class="booking-card-btn">Rezerv Et 📅</a>
        </div>
      `);
    } else if (type === 'countdown') {
      const targetDate = extra.target_date || '2026-12-31T23:59:59';
      blocksHtml.push(`
        <div class="module-countdown-card" data-target="${escapeHtml(targetDate)}">
          <div class="cd-card-title">⏳ ${escapeHtml(l.title || 'Geri Sayım')}</div>
          <div class="cd-timer-grid">
            <div class="cd-unit-box"><span class="cd-num cd-days">00</span><span class="cd-label">Gün</span></div>
            <div class="cd-unit-box"><span class="cd-num cd-hours">00</span><span class="cd-label">Saat</span></div>
            <div class="cd-unit-box"><span class="cd-num cd-minutes">00</span><span class="cd-label">Dəqiqə</span></div>
            <div class="cd-unit-box"><span class="cd-num cd-seconds">00</span><span class="cd-label">Saniyə</span></div>
          </div>
          ${l.url ? `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener" class="cd-action-btn">${escapeHtml(extra.btn_text || 'İndi İştirak Et')}</a>` : ''}
        </div>
      `);
    } else if (type === 'faq') {
      const items = (extra.items && Array.isArray(extra.items) && extra.items.length)
        ? extra.items
        : [
            { q: l.title || 'Necə sifariş verə bilərəm?', a: l.description || 'Keçid linkinə daxil olaraq rahat şəkildə sifarişinizi tamamlaya bilərsiniz.' },
            { q: 'Çatdırılma nə qədər vaxt aparır?', a: 'Sifarişlər 1-3 iş günü ərzində ünvana çatdırılır.' }
          ];
      blocksHtml.push(`
        <div class="module-faq-card">
          <div class="faq-card-head">❓ ${escapeHtml(l.title || 'Tez-tez Verilən Suallar')}</div>
          <div class="faq-list">
            ${items.map(item => `
              <details class="faq-item">
                <summary class="faq-question">${escapeHtml(item.q || item.question || '')} <span>▾</span></summary>
                <div class="faq-answer">${escapeHtml(item.a || item.answer || '')}</div>
              </details>
            `).join('')}
          </div>
        </div>
      `);
    } else if (type === 'testimonials') {
      const ratingStars = '⭐'.repeat(extra.rating ? Math.min(5, Math.max(1, parseInt(extra.rating, 10))) : 5);
      blocksHtml.push(`
        <div class="module-testimonial-card">
          <div class="testi-rating">${ratingStars}</div>
          <div class="testi-quote">“${escapeHtml(l.description || l.title || 'Mükəmməl xidmət!')}”</div>
          <div class="testi-client">— ${escapeHtml(extra.author || l.title || 'Məmnun Müştəri')}</div>
        </div>
      `);
    } else if (type === 'folder') {
      blocksHtml.push(`
        <details class="module-folder-wrap">
          <summary class="folder-header-btn">
            <span>📁 ${escapeHtml(l.title || 'Qovluq')}</span>
            <span>▾</span>
          </summary>
          <div class="folder-inner-body">
            ${l.description ? `<div>${escapeHtml(l.description)}</div>` : ''}
            ${l.url ? `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener" class="folder-main-link">Keçidi aç ↗</a>` : ''}
          </div>
        </details>
      `);
    } else if (type === 'tabs') {
      const tabList = (extra.tabs && Array.isArray(extra.tabs) && extra.tabs.length) ? extra.tabs : ['Yenilər', 'Populyar'];
      blocksHtml.push(`
        <div class="module-tabs-bar">
          <div class="tab-item-pill active">${escapeHtml(l.title || 'Bütün')}</div>
          ${tabList.map(tab => `<div class="tab-item-pill">${escapeHtml(tab)}</div>`).join('')}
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
    body.is-preview-mode .profile-container { padding-top: 24px; min-height: 100vh; }
  </style>
</head>
<body class="${theme} ${radiusClass} ${styleClass} ${fontClass} is-preview-mode" ${customInlineStyles ? `style="${customInlineStyles}"` : ''}>
  <main class="profile-container preview-container">
    <div class="profile-top-actions">
      <button type="button" class="action-circle-btn" title="İzlə">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
      </button>
      <button type="button" class="action-circle-btn" title="Paylaş">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
      </button>
    </div>

    <div class="avatar-wrapper">
      <img src="${escapeHtml(avatar)}" alt="${displayName}" class="avatar-img" onerror="this.src='/assets/avatar-donika.parker.jpg'">
      <span class="verified-badge" title="Verified Creator">✓</span>
    </div>

    <h1 class="profile-name">${displayName}</h1>
    <div class="profile-handle">@${handle}</div>

    ${bio ? `<p class="profile-bio">${bio}</p>` : ''}

    ${socialIcons.length ? `<div class="social-links">${socialIcons.join('')}</div>` : ''}

    <div class="links-list">
      ${linksHtml || `
        <div class="link-card"><div class="link-card-content"><div><div class="link-title">Example Button 1</div></div></div><span class="link-arrow">→</span></div>
        <div class="link-card"><div class="link-card-content"><div><div class="link-title">Example Button 2</div></div></div><span class="link-arrow">→</span></div>
        <div class="link-card"><div class="link-card-content"><div><div class="link-title">Example Button 3</div></div></div><span class="link-arrow">→</span></div>
        <div class="link-card"><div class="link-card-content"><div><div class="link-title">Example Button 4</div></div></div><span class="link-arrow">→</span></div>
      `}
    </div>

    <div class="footer-banner">
      <a href="/#claim" class="made-with-pill" target="_blank">
        <span>⚡ Liinks ilə yaradılıb</span>
      </a>
    </div>
  </main>
  <script>
    function copyDiscountCode(btn, code, url) {
      if (!code) return;
      navigator.clipboard.writeText(code).then(() => {
        const actionSpan = btn.querySelector('.badge-action');
        const oldText = actionSpan ? actionSpan.innerText : '';
        if (actionSpan) actionSpan.innerText = 'Kopyalandı! ✓';
        btn.style.background = '#86efac';
        setTimeout(() => {
          if (actionSpan) actionSpan.innerText = oldText || 'Kopyala';
          btn.style.background = '';
        }, 1200);
      }).catch(() => { prompt('Kod:', code); });
    }
    function handleProfileFormSubmit(e, form) {
      e.preventDefault();
      alert('Mesajınız uğurla çatdırıldı! (Canlı önizləmə)');
      form.reset();
    }
    function handleEmailCaptureSubmit(e, form) {
      e.preventDefault();
      alert('Emailiniz uğurla abunə olundu! (Canlı önizləmə)');
      form.reset();
    }
    document.querySelectorAll('.module-countdown-card[data-target]').forEach(card => {
      const targetStr = card.getAttribute('data-target');
      if (!targetStr) return;
      const targetTime = new Date(targetStr).getTime();
      const dEl = card.querySelector('.cd-days');
      const hEl = card.querySelector('.cd-hours');
      const mEl = card.querySelector('.cd-minutes');
      const sEl = card.querySelector('.cd-seconds');
      function updateClock() {
        const now = Date.now();
        const diff = Math.max(0, targetTime - now);
        if (dEl) dEl.innerText = String(Math.floor(diff / (1000 * 60 * 60 * 24))).padStart(2, '0');
        if (hEl) hEl.innerText = String(Math.floor((diff / (1000 * 60 * 60)) % 24)).padStart(2, '0');
        if (mEl) mEl.innerText = String(Math.floor((diff / 1000 / 60) % 60)).padStart(2, '0');
        if (sEl) sEl.innerText = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');
      }
      updateClock();
      setInterval(updateClock, 1000);
    });
  </script>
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

    // Top status displays
    const fullHandle = `links.wwa.az/@${currentUser.handle}`;
    const badgeHandle = document.getElementById('badgeHandle');
    if (badgeHandle) badgeHandle.textContent = fullHandle;

    const phoneUrlText = document.getElementById('phoneUrlText');
    if (phoneUrlText) phoneUrlText.textContent = fullHandle;

    const sidebarUserAvatarLink = document.getElementById('sidebarUserAvatarLink');
    if (sidebarUserAvatarLink) sidebarUserAvatarLink.href = `/${currentUser.handle}`;

    if (currentProfile.avatar) {
      const headerUserAvatar = document.getElementById('headerUserAvatar');
      if (headerUserAvatar) headerUserAvatar.src = currentProfile.avatar;

      const accHeaderAvatarThumb = document.getElementById('accHeaderAvatarThumb');
      if (accHeaderAvatarThumb) accHeaderAvatarThumb.src = currentProfile.avatar;
    }

    // Profile Inputs
    if (document.getElementById('profName')) document.getElementById('profName').value = currentUser.name || '';
    if (document.getElementById('profAvatar')) document.getElementById('profAvatar').value = currentProfile.avatar || '';
    if (document.getElementById('profBio')) document.getElementById('profBio').value = currentProfile.bio || '';

    let socials = {};
    try { socials = JSON.parse(currentProfile.socials || '{}'); } catch {}
    if (document.getElementById('socInstagram')) document.getElementById('socInstagram').value = socials.instagram || '';
    if (document.getElementById('socYoutube')) document.getElementById('socYoutube').value = socials.youtube || '';
    if (document.getElementById('socTiktok')) document.getElementById('socTiktok').value = socials.tiktok || '';
    if (document.getElementById('socTwitter')) document.getElementById('socTwitter').value = socials.twitter || '';
    if (document.getElementById('socLinkedin')) document.getElementById('socLinkedin').value = socials.linkedin || '';
    if (document.getElementById('socWebsite')) document.getElementById('socWebsite').value = socials.website || '';
    if (document.getElementById('socEmail')) document.getElementById('socEmail').value = socials.email || '';

    // Design Inputs
    selectedTheme = currentProfile.theme || 'lavender';
    document.querySelectorAll('.studio-theme-card').forEach(pill => {
      pill.classList.toggle('active', pill.dataset.theme === selectedTheme);
    });

    selectedBgMode = currentDesign.bgType || 'theme';
    switchBgMode(selectedBgMode);

    if (currentDesign.bgColor && document.getElementById('customBgColorText')) {
      document.getElementById('customBgColorText').value = currentDesign.bgColor;
      if (document.getElementById('customBgColorPick')) document.getElementById('customBgColorPick').value = currentDesign.bgColor;
    }
    if (currentDesign.bgGradient && document.getElementById('customGradientCode')) {
      document.getElementById('customGradientCode').value = currentDesign.bgGradient;
    }
    if (currentDesign.bgImage && document.getElementById('customBgImage')) {
      document.getElementById('customBgImage').value = currentDesign.bgImage;
    }

    selectedRadius = currentDesign.btnRadius || 'pill';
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

    if (currentDesign.customTextColor && document.getElementById('customTextColorText')) {
      document.getElementById('customTextColorText').value = currentDesign.customTextColor;
      if (document.getElementById('customTextColorPick')) document.getElementById('customTextColorPick').value = currentDesign.customTextColor;
    }
    if (currentDesign.customCardBg && document.getElementById('customCardBgText')) {
      document.getElementById('customCardBgText').value = currentDesign.customCardBg;
      if (document.getElementById('customCardBgPick')) document.getElementById('customCardBgPick').value = currentDesign.customCardBg;
    }

    pushStyleState();
    renderLinks();
    updateLivePreview();
  } catch (err) {
    console.error('Error loading dashboard data:', err);
  }
}

// Background Mode Tab Switcher
function switchBgMode(mode) {
  selectedBgMode = mode;
  document.querySelectorAll('.bg-mode-btn-sm').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.bgmode === mode);
  });

  const customBgColorWrap = document.getElementById('customBgColorWrap');
  const customGradientWrap = document.getElementById('customGradientWrap');
  const customImageWrap = document.getElementById('customImageWrap');

  if (customBgColorWrap) customBgColorWrap.style.display = mode === 'color' ? 'block' : 'none';
  if (customGradientWrap) customGradientWrap.style.display = mode === 'gradient' ? 'block' : 'none';
  if (customImageWrap) customImageWrap.style.display = mode === 'image' ? 'block' : 'none';

  updateLivePreview();
}

document.querySelectorAll('.bg-mode-btn-sm').forEach(btn => {
  btn.addEventListener('click', () => {
    switchBgMode(btn.dataset.bgmode);
    pushStyleState();
  });
});

// Radius, Style, Font Button Listeners
document.querySelectorAll('[data-radius]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-radius]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedRadius = btn.dataset.radius;
    updateLivePreview();
    pushStyleState();
  });
});

document.querySelectorAll('[data-style]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-style]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedStyle = btn.dataset.style;
    updateLivePreview();
    pushStyleState();
  });
});

document.querySelectorAll('[data-font]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-font]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedFont = btn.dataset.font;
    updateLivePreview();
    pushStyleState();
  });
});

// Theme Selector
const themeOptions = document.getElementById('themeOptions');
if (themeOptions) {
  themeOptions.addEventListener('click', (e) => {
    const card = e.target.closest('.studio-theme-card');
    if (!card) return;
    document.querySelectorAll('.studio-theme-card').forEach(p => p.classList.remove('active'));
    card.classList.add('active');
    selectedTheme = card.dataset.theme;
    updateLivePreview();
    pushStyleState();
  });
}

// Device View Switcher (Mobile vs Desktop)
window.switchDeviceView = (mode) => {
  const wrap = document.getElementById('canvasViewportWrap');
  const btnMobile = document.getElementById('btnViewMobile');
  const btnDesktop = document.getElementById('btnViewDesktop');
  if (mode === 'desktop') {
    wrap?.classList.add('view-desktop');
    btnDesktop?.classList.add('active');
    btnMobile?.classList.remove('active');
  } else {
    wrap?.classList.remove('view-desktop');
    btnMobile?.classList.add('active');
    btnDesktop?.classList.remove('active');
  }
};

// Add Tab Prompt
window.openAddTabPrompt = () => {
  const name = prompt('Yeni tab adı daxil edin (Məs: Portfel, Məhsullar):', '');
  if (name && name.trim()) {
    openCreateModal('tabs');
    const titleInput = document.getElementById('moduleTitle');
    if (titleInput) titleInput.value = name.trim();
  }
};

// Media Gallery
window.openMediaGallery = () => {
  openCreateModal('image');
};

// Quick Paste in Bar
window.handleQuickPasteKey = async (e) => {
  if (e.key === 'Enter') {
    const val = e.target.value.trim();
    if (!val) return;
    let type = 'url';
    if (val.includes('youtube.com') || val.includes('youtu.be') || val.includes('vimeo.com')) type = 'video';
    else if (val.includes('spotify.com') || val.includes('soundcloud.com')) type = 'audio';
    else if (val.includes('instagram.com')) type = 'instagram';

    try {
      const res = await fetch('/api/user/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          title: val,
          url: val,
          icon: type === 'video' ? '🎬' : (type === 'audio' ? '🎵' : '🔗')
        })
      });
      if (res.ok) {
        e.target.value = '';
        showToast('Yeni blok əlavə edildi!');
        await reloadLinks();
        updateLivePreview();
      }
    } catch (err) {
      console.error(err);
    }
  }
};

// Publish Button Handler
window.handlePublishClick = () => {
  copyHandleLink();
  showToast('Səhifəniz canlıdır! Link kopyalandı ⚡');
  if (currentUser) {
    const fullUrl = `${window.location.origin}/${currentUser.handle}`;
    window.open(fullUrl, '_blank');
  }
};

// Save Design Form
const designForm = document.getElementById('designForm');
if (designForm) {
  designForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('saveDesignBtn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saxlanılır...';
    }

    const designPayload = {
      bgType: selectedBgMode,
      bgColor: document.getElementById('customBgColorText')?.value.trim() || '',
      bgGradient: document.getElementById('customGradientCode')?.value.trim() || '',
      bgImage: document.getElementById('customBgImage')?.value.trim() || '',
      btnRadius: selectedRadius,
      btnStyle: selectedStyle,
      fontFamily: selectedFont,
      customTextColor: document.getElementById('customTextColorText')?.value.trim() || '',
      customCardBg: document.getElementById('customCardBgText')?.value.trim() || ''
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
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = '💾 Dizaynı yadda saxla';
      }
    }
  });
}

// Save Profile Form (Header Accordion)
const profileForm = document.getElementById('profileForm');
if (profileForm) {
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('saveProfileBtn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saxlanılır...';
    }

    const payload = {
      name: document.getElementById('profName')?.value.trim() || '',
      avatar: document.getElementById('profAvatar')?.value.trim() || '',
      bio: document.getElementById('profBio')?.value.trim() || '',
      theme: selectedTheme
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
      if (payload.avatar) {
        const headerAvatar = document.getElementById('headerUserAvatar');
        if (headerAvatar) headerAvatar.src = payload.avatar;
        const accAvatar = document.getElementById('accHeaderAvatarThumb');
        if (accAvatar) accAvatar.src = payload.avatar;
      }
      updateLivePreview();
    } catch (err) {
      alert(err.message);
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Yadda saxla';
      }
    }
  });
}

// Quick Socials Saver
window.saveSocialsQuick = async () => {
  const payload = {
    socials: {
      instagram: document.getElementById('socInstagram')?.value.trim() || '',
      youtube: document.getElementById('socYoutube')?.value.trim() || '',
      tiktok: document.getElementById('socTiktok')?.value.trim() || '',
      twitter: document.getElementById('socTwitter')?.value.trim() || '',
      linkedin: document.getElementById('socLinkedin')?.value.trim() || '',
      website: document.getElementById('socWebsite')?.value.trim() || '',
      email: document.getElementById('socEmail')?.value.trim() || ''
    }
  };
  try {
    await fetch('/api/user/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    showToast('Sosial şəbəkələr saxlanıldı!');
    updateLivePreview();
  } catch (err) {
    alert(err.message);
  }
};

window.saveAnnouncementQuick = () => {
  const text = document.getElementById('announcementText')?.value.trim();
  if (text) {
    // Add as marquee or sticky note block
    fetch('/api/user/links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'marquee', title: text })
    }).then(() => {
      showToast('Elan profilə əlavə edildi!');
      reloadLinks();
      updateLivePreview();
    });
  }
};

window.saveFooterQuick = () => {
  showToast('Footer məlumatı yeniləndi!');
};

// Filter Styles Accordion
window.filterStylesMenu = (query) => {
  const q = (query || '').toLowerCase().trim();
  document.querySelectorAll('.studio-style-accordion').forEach(acc => {
    const text = acc.innerText.toLowerCase();
    acc.style.display = text.includes(q) ? 'block' : 'none';
  });
};

// Render Links / Modules List in Left Pane
function renderLinks() {
  const container = document.getElementById('linksList');
  const badge = document.getElementById('moduleCountBadge');
  if (badge) badge.textContent = currentLinks.length;

  if (!container) return;

  if (!currentLinks.length) {
    container.innerHTML = '<div style="text-align:center;padding:24px 12px;color:#94a3b8;font-size:13px;background:#fafafc;border-radius:12px;border:1px dashed #cbd5e1;">Hələ heç bir blok əlavə etməmisiniz. Yuxarıdakı "Add block" düyməsindən istifadə edin!</div>';
    return;
  }

  container.innerHTML = currentLinks.map((l, idx) => {
    const type = l.type || 'link';
    const isGrid = (l.grid_size === 2 || l.layout === 'THUMBNAIL_GRID_2');

    let badgeClass = 'badge-link';
    let badgeLabel = 'Keçid';
    let defaultIcon = '🔗';

    if (type === 'card') {
      badgeClass = 'badge-card'; badgeLabel = 'Şəkilli Kart'; defaultIcon = '🖼️';
    } else if (type === 'text') {
      badgeClass = 'badge-text'; badgeLabel = 'Mətn / Başlıq'; defaultIcon = '✍️';
    } else if (type === 'banner') {
      badgeClass = 'badge-banner'; badgeLabel = 'Banner'; defaultIcon = '📸';
    } else if (type === 'embed') {
      badgeClass = 'badge-embed'; badgeLabel = 'Media'; defaultIcon = '🎬';
    } else if (type === 'divider') {
      badgeClass = 'badge-divider'; badgeLabel = 'Ayırıcı'; defaultIcon = '➖';
    } else if (type === 'discount') {
      badgeClass = 'badge-discount'; badgeLabel = 'Endirim Kodu'; defaultIcon = '🏷️';
    } else if (type === 'email') {
      badgeClass = 'badge-email'; badgeLabel = 'Email'; defaultIcon = '✉️';
    } else if (type === 'file') {
      badgeClass = 'badge-file'; badgeLabel = 'Fayl'; defaultIcon = '📄';
    } else if (type === 'image') {
      badgeClass = 'badge-card'; badgeLabel = 'Şəkil'; defaultIcon = '🖼️';
    } else if (type === 'audio') {
      badgeClass = 'badge-audio'; badgeLabel = 'Audio'; defaultIcon = '🎵';
    } else if (type === 'video') {
      badgeClass = 'badge-video'; badgeLabel = 'Video'; defaultIcon = '🎬';
    } else if (type === 'resume') {
      badgeClass = 'badge-resume'; badgeLabel = 'Resume'; defaultIcon = '💼';
    } else if (type === 'instagram') {
      badgeClass = 'badge-instagram'; badgeLabel = 'Instagram'; defaultIcon = '📷';
    } else if (type === 'sticky_note') {
      badgeClass = 'badge-sticky'; badgeLabel = 'Sticky Note'; defaultIcon = '📌';
    } else if (type === 'timeline') {
      badgeClass = 'badge-timeline'; badgeLabel = 'Timeline'; defaultIcon = '🗺️';
    } else if (type === 'quote') {
      badgeClass = 'badge-quote'; badgeLabel = 'Quote'; defaultIcon = '💬';
    } else if (type === 'marquee') {
      badgeClass = 'badge-marquee'; badgeLabel = 'Marquee'; defaultIcon = '📢';
    } else if (type === 'form') {
      badgeClass = 'badge-form'; badgeLabel = 'Form'; defaultIcon = '📝';
    } else if (type === 'collect_emails') {
      badgeClass = 'badge-capture'; badgeLabel = 'Bülleten'; defaultIcon = '📬';
    } else if (type === 'donate') {
      badgeClass = 'badge-donate'; badgeLabel = 'Donate'; defaultIcon = '☕';
    } else if (type === 'follow') {
      badgeClass = 'badge-follow'; badgeLabel = 'Follow'; defaultIcon = '👥';
    } else if (type === 'booking') {
      badgeClass = 'badge-booking'; badgeLabel = 'Booking'; defaultIcon = '📅';
    } else if (type === 'countdown') {
      badgeClass = 'badge-countdown'; badgeLabel = 'Countdown'; defaultIcon = '⏳';
    } else if (type === 'faq') {
      badgeClass = 'badge-faq'; badgeLabel = 'FAQ'; defaultIcon = '❓';
    } else if (type === 'testimonials') {
      badgeClass = 'badge-testimonial'; badgeLabel = 'Rəy'; defaultIcon = '⭐';
    } else if (type === 'heading') {
      badgeClass = 'badge-heading'; badgeLabel = 'Heading'; defaultIcon = '🏷️';
    } else if (type === 'folder') {
      badgeClass = 'badge-folder'; badgeLabel = 'Folder'; defaultIcon = '📁';
    } else if (type === 'tabs') {
      badgeClass = 'badge-tabs'; badgeLabel = 'Tab'; defaultIcon = '📑';
    }

    const img = l.image_url || l.thumbnail;
    const iconDisplay = img
      ? `<img src="${escapeHtml(img)}" alt="" onerror="this.onerror=null;this.src='/assets/iiamj-post1.png';">`
      : (l.icon || defaultIcon);

    const titleDisplay = escapeHtml(l.title || (type === 'divider' ? 'Ayırıcı Xətt' : l.url || 'Blok'));
    const urlDisplay = l.url ? escapeHtml(l.url) : (l.description ? escapeHtml(l.description) : '');

    return `
      <div class="dash-link-card ${l.active ? '' : 'inactive'}" data-id="${l.id}">
        <div class="dash-link-left">
          <div class="dash-reorder-btns">
            <button class="reorder-btn" onclick="moveModuleUp(${idx})" ${idx === 0 ? 'disabled style="opacity:0.3;"' : ''} title="Yuxarı">▲</button>
            <button class="reorder-btn" onclick="moveModuleDown(${idx})" ${idx === currentLinks.length - 1 ? 'disabled style="opacity:0.3;"' : ''} title="Aşağı">▼</button>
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
            ${l.active ? '🟢' : '⚪'}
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

// ==========================================================================
// Add Block Modal Picker Functions
// ==========================================================================
window.openAddBlockPicker = () => {
  const modal = document.getElementById('addBlockModal');
  if (modal) modal.style.display = 'flex';
};

window.closeAddBlockPicker = () => {
  const modal = document.getElementById('addBlockModal');
  if (modal) modal.style.display = 'none';
};

window.selectBlockFromPicker = (type) => {
  closeAddBlockPicker();
  openCreateModal(type);
};

window.filterAddBlockCards = (query) => {
  const q = (query || '').toLowerCase().trim();
  document.querySelectorAll('#liinksModulesGrid .n5AVp7639ozl25kzU_p9').forEach(btn => {
    const text = btn.innerText.toLowerCase();
    btn.style.display = text.includes(q) ? 'flex' : 'none';
  });
};

window.filterAddBlockCat = (cat, btn) => {
  document.querySelectorAll('.picker-cat-pills .cat-pill').forEach(p => p.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.querySelectorAll('#liinksModulesGrid .n5AVp7639ozl25kzU_p9').forEach(card => {
    if (cat === 'all' || card.dataset.cat === cat) {
      card.style.display = 'flex';
    } else {
      card.style.display = 'none';
    }
  });
};

// ==========================================================================
// Modal Form & Dynamic Fields Handling
// ==========================================================================
const modal = document.getElementById('moduleModal');
const moduleForm = document.getElementById('moduleForm');
const moduleTypeSelect = document.getElementById('moduleTypeSelect');

const fGroupTitle = document.getElementById('fGroupTitle');
const fGroupUrl = document.getElementById('fGroupUrl');
const fGroupDesc = document.getElementById('fGroupDesc');
const fGroupImage = document.getElementById('fGroupImage');
const fGroupIcon = document.getElementById('fGroupIcon');
const fGroupGrid = document.getElementById('fGroupGrid');

const fGroupExtraCode = document.getElementById('fGroupExtraCode');
const fGroupExtraDate = document.getElementById('fGroupExtraDate');
const fGroupExtraCompany = document.getElementById('fGroupExtraCompany');
const fGroupExtraPeriod = document.getElementById('fGroupExtraPeriod');
const fGroupExtraAuthor = document.getElementById('fGroupExtraAuthor');
const fGroupExtraRole = document.getElementById('fGroupExtraRole');
const fGroupExtraBtnText = document.getElementById('fGroupExtraBtnText');
const fGroupExtraColor = document.getElementById('fGroupExtraColor');

const lblTitle = document.getElementById('lblTitle');
const lblUrl = document.getElementById('lblUrl');
const lblDesc = document.getElementById('lblDesc');
const lblImage = document.getElementById('lblImage');

function updateModalFieldsForType(type) {
  if (fGroupTitle) fGroupTitle.style.display = 'block';
  if (fGroupUrl) fGroupUrl.style.display = 'block';
  if (fGroupDesc) fGroupDesc.style.display = 'none';
  if (fGroupImage) fGroupImage.style.display = 'none';
  if (fGroupIcon) fGroupIcon.style.display = 'none';
  if (fGroupGrid) fGroupGrid.style.display = 'none';

  if (fGroupExtraCode) fGroupExtraCode.style.display = 'none';
  if (fGroupExtraDate) fGroupExtraDate.style.display = 'none';
  if (fGroupExtraCompany) fGroupExtraCompany.style.display = 'none';
  if (fGroupExtraPeriod) fGroupExtraPeriod.style.display = 'none';
  if (fGroupExtraAuthor) fGroupExtraAuthor.style.display = 'none';
  if (fGroupExtraRole) fGroupExtraRole.style.display = 'none';
  if (fGroupExtraBtnText) fGroupExtraBtnText.style.display = 'none';
  if (fGroupExtraColor) fGroupExtraColor.style.display = 'none';

  const urlInput = document.getElementById('moduleUrl');
  if (urlInput) urlInput.required = false;

  if (lblTitle) lblTitle.textContent = 'Başlıq';
  if (lblUrl) lblUrl.textContent = 'Keçid (URL)';
  if (lblDesc) lblDesc.textContent = 'Açıqlama / Təsvir';
  if (lblImage) lblImage.textContent = 'Şəkil URL-i';

  if (type === 'link' || type === 'url') {
    if (lblTitle) lblTitle.textContent = 'Düymə Başlığı';
    if (lblUrl) lblUrl.textContent = 'Keçid (URL)';
    if (fGroupIcon) fGroupIcon.style.display = 'block';
    if (urlInput) urlInput.required = true;
  } else if (type === 'discount') {
    if (lblTitle) lblTitle.textContent = 'Təklif / Brend Başlığı';
    if (lblUrl) lblUrl.textContent = 'Mağaza / Təklif Keçidi (URL)';
    if (lblDesc) lblDesc.textContent = 'Endirim Qaydası və ya Açıqlaması';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (fGroupExtraCode) fGroupExtraCode.style.display = 'block';
  } else if (type === 'email') {
    if (lblTitle) lblTitle.textContent = 'Düymə Başlığı (Məs: Email yaz)';
    if (lblUrl) lblUrl.textContent = 'Email Ünvanı (Məs: info@example.com)';
    if (lblDesc) lblDesc.textContent = 'Əlavə qeyd və ya açıqlama';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (urlInput) urlInput.required = true;
  } else if (type === 'file') {
    if (lblTitle) lblTitle.textContent = 'Faylın Adı (Məs: Portfel PDF, CV)';
    if (lblUrl) lblUrl.textContent = 'Faylın Yükləmə Linki (URL)';
    if (lblDesc) lblDesc.textContent = 'Fayl haqqında qısa məlumat (Format, ölçü)';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (urlInput) urlInput.required = true;
  } else if (type === 'card' || type === 'image' || type === 'banner') {
    if (lblTitle) lblTitle.textContent = 'Şəkil / Kart Başlığı';
    if (lblUrl) lblUrl.textContent = 'Tıklanma Keçidi (İstəyə bağlı)';
    if (lblDesc) lblDesc.textContent = 'Mətn / Təsvir / Qiymət';
    if (lblImage) lblImage.textContent = 'Şəkil URL-i (Thumbnail və ya Afişa)';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (fGroupImage) fGroupImage.style.display = 'block';
    if (fGroupGrid) fGroupGrid.style.display = 'block';
  } else if (type === 'audio') {
    if (lblTitle) lblTitle.textContent = 'Audio / Mahnı Başlığı';
    if (lblUrl) lblUrl.textContent = 'Spotify / Apple Music / Audio Linki';
    if (lblDesc) lblDesc.textContent = 'Mahnı və ya ifaçı haqqında qeyd';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (urlInput) urlInput.required = true;
  } else if (type === 'video' || type === 'embed') {
    if (lblTitle) lblTitle.textContent = 'Video Başlığı';
    if (lblUrl) lblUrl.textContent = 'YouTube və ya Vimeo Linki';
    if (urlInput) urlInput.required = true;
  } else if (type === 'resume') {
    if (lblTitle) lblTitle.textContent = 'Vəzifə (Məs: Senior UI/UX Dizayner)';
    if (lblDesc) lblDesc.textContent = 'Təcrübə, layihələr və görülən işlər';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (fGroupExtraCompany) fGroupExtraCompany.style.display = 'block';
    if (fGroupExtraPeriod) fGroupExtraPeriod.style.display = 'block';
  } else if (type === 'instagram') {
    if (lblTitle) lblTitle.textContent = 'Instagram İstifadəçi Adı (@ olmadan)';
    if (lblUrl) lblUrl.textContent = 'Instagram Profil Linki';
    if (lblImage) lblImage.textContent = 'Nümunə Post Şəkli URL-i';
    if (fGroupImage) fGroupImage.style.display = 'block';
  } else if (type === 'text') {
    if (lblTitle) lblTitle.textContent = 'Bölmə Başlığı (İstəyə bağlı)';
    if (lblDesc) lblDesc.textContent = 'Mətn / Hekayəniz / Paraqraf';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
  } else if (type === 'sticky_note') {
    if (lblTitle) lblTitle.textContent = 'Qeyd Başlığı (Məs: Rezervasiyalar açıqdır!)';
    if (lblDesc) lblDesc.textContent = 'Qeyd mətni və ya vacib elan';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (fGroupExtraColor) fGroupExtraColor.style.display = 'block';
  } else if (type === 'timeline') {
    if (lblTitle) lblTitle.textContent = 'Yol Xəritəsi / Tarixçə Başlığı';
    if (lblDesc) lblDesc.textContent = 'Mərhələlər (Hər sətrə bir addım yazın)';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
  } else if (type === 'quote') {
    if (lblTitle) lblTitle.textContent = 'Sitat Mətni';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupExtraAuthor) fGroupExtraAuthor.style.display = 'block';
    if (fGroupExtraRole) fGroupExtraRole.style.display = 'block';
  } else if (type === 'marquee') {
    if (lblTitle) lblTitle.textContent = 'Canlı Hərəkət Edən Elan Mətni';
    if (lblDesc) lblDesc.textContent = 'İkinci Elan Mətni (Alternativ)';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
  } else if (type === 'form') {
    if (lblTitle) lblTitle.textContent = 'Form Başlığı (Məs: Əlaqə formu)';
    if (lblDesc) lblDesc.textContent = 'Açıqlama və ya təlimat mətni';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (fGroupExtraBtnText) fGroupExtraBtnText.style.display = 'block';
  } else if (type === 'collect_emails') {
    if (lblTitle) lblTitle.textContent = 'Bülleten Başlığı (Məs: Yeniliklərə abunə ol)';
    if (lblDesc) lblDesc.textContent = 'Açıqlama mətni';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (fGroupExtraBtnText) fGroupExtraBtnText.style.display = 'block';
  } else if (type === 'donate') {
    if (lblTitle) lblTitle.textContent = 'İanə Başlığı (Məs: Yaradıcılığıma dəstək ol)';
    if (lblUrl) lblUrl.textContent = 'Buy Me a Coffee və ya Dəstək Linki';
    if (lblDesc) lblDesc.textContent = 'Açıqlama mətni';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (urlInput) urlInput.required = true;
  } else if (type === 'follow') {
    if (lblTitle) lblTitle.textContent = 'Bizi İzləyin Başlığı';
    if (lblUrl) lblUrl.textContent = 'Əsas Sosial Şəbəkə Linki';
  } else if (type === 'booking') {
    if (lblTitle) lblTitle.textContent = 'Görüş / Rezervasiya Başlığı';
    if (lblUrl) lblUrl.textContent = 'Calendly və ya Təqvim Keçidi (URL)';
    if (lblDesc) lblDesc.textContent = 'Görüş müddəti və qaydaları';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (urlInput) urlInput.required = true;
  } else if (type === 'countdown') {
    if (lblTitle) lblTitle.textContent = 'Geri Sayım Başlığı (Məs: Yeni Kursun Başlanması)';
    if (lblUrl) lblUrl.textContent = 'Qeydiyyat / İştirak Keçidi (İstəyə bağlı)';
    if (fGroupExtraDate) fGroupExtraDate.style.display = 'block';
    if (fGroupExtraBtnText) fGroupExtraBtnText.style.display = 'block';
  } else if (type === 'faq') {
    if (lblTitle) lblTitle.textContent = 'FAQ Başlığı (Məs: Tez-tez verilən suallar)';
    if (lblDesc) lblDesc.textContent = 'Açıqlama və ya sual-cavab mətni';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
  } else if (type === 'testimonials') {
    if (lblTitle) lblTitle.textContent = 'Müştəri Rəyi (Sitat)';
    if (lblDesc) lblDesc.textContent = 'Əlavə təfərrüat və ya layihə haqqında';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (fGroupExtraAuthor) fGroupExtraAuthor.style.display = 'block';
    if (fGroupExtraRole) fGroupExtraRole.style.display = 'block';
  } else if (type === 'heading' || type === 'divider') {
    if (lblTitle) lblTitle.textContent = 'Bölmə Başlığı (Boş saxlasanız ayırıcı xətt olar)';
    if (lblDesc) lblDesc.textContent = 'Alt başlıq və ya izahat (İstəyə bağlı)';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
  } else if (type === 'folder') {
    if (lblTitle) lblTitle.textContent = 'Qovluq Başlığı (Məs: Faydalı Keçidlər)';
    if (lblUrl) lblUrl.textContent = 'Əsas keçid linki (İstəyə bağlı)';
    if (lblDesc) lblDesc.textContent = 'Qovluq daxili açıqlama və ya keçidlər';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
  } else if (type === 'tabs') {
    if (lblTitle) lblTitle.textContent = 'Əsas Tab Başlığı (Məs: Məhsullar)';
    if (lblDesc) lblDesc.textContent = 'Digər tablar (vergüllə: Kurslar, Kitablar, Blog)';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
  }
}

if (moduleTypeSelect) {
  moduleTypeSelect.addEventListener('change', () => {
    updateModalFieldsForType(moduleTypeSelect.value);
  });
}

window.openCreateModal = (type = 'url', isGrid = false) => {
  const modalHeading = document.getElementById('modalHeading');
  if (modalHeading) modalHeading.textContent = 'Yeni Blok Əlavə Et';
  if (document.getElementById('editModuleId')) document.getElementById('editModuleId').value = '';
  if (moduleTypeSelect) moduleTypeSelect.value = type;
  if (document.getElementById('moduleTitle')) document.getElementById('moduleTitle').value = '';
  if (document.getElementById('moduleUrl')) document.getElementById('moduleUrl').value = '';
  if (document.getElementById('moduleDesc')) document.getElementById('moduleDesc').value = '';
  if (document.getElementById('moduleImage')) document.getElementById('moduleImage').value = '';
  if (document.getElementById('moduleIcon')) document.getElementById('moduleIcon').value = '🔗';
  if (document.getElementById('moduleGridCheck')) document.getElementById('moduleGridCheck').checked = isGrid;

  // Clear extra inputs
  if (document.getElementById('moduleExtraCode')) document.getElementById('moduleExtraCode').value = '';
  if (document.getElementById('moduleExtraDate')) document.getElementById('moduleExtraDate').value = '';
  if (document.getElementById('moduleExtraCompany')) document.getElementById('moduleExtraCompany').value = '';
  if (document.getElementById('moduleExtraPeriod')) document.getElementById('moduleExtraPeriod').value = '';
  if (document.getElementById('moduleExtraAuthor')) document.getElementById('moduleExtraAuthor').value = '';
  if (document.getElementById('moduleExtraRole')) document.getElementById('moduleExtraRole').value = '';
  if (document.getElementById('moduleExtraBtnText')) document.getElementById('moduleExtraBtnText').value = '';
  if (document.getElementById('moduleExtraColor')) document.getElementById('moduleExtraColor').value = '#fef08a';

  updateModalFieldsForType(type);
  if (modal) modal.style.display = 'flex';
};

window.editModule = (id) => {
  const mod = currentLinks.find(l => l.id === id);
  if (!mod) return;
  const modalHeading = document.getElementById('modalHeading');
  if (modalHeading) modalHeading.textContent = 'Bloku Redaktə Et';
  if (document.getElementById('editModuleId')) document.getElementById('editModuleId').value = mod.id;
  
  const type = mod.type || 'url';
  if (moduleTypeSelect) moduleTypeSelect.value = type;
  if (document.getElementById('moduleTitle')) document.getElementById('moduleTitle').value = mod.title || '';
  if (document.getElementById('moduleUrl')) document.getElementById('moduleUrl').value = mod.url || '';
  if (document.getElementById('moduleDesc')) document.getElementById('moduleDesc').value = mod.description || '';
  if (document.getElementById('moduleImage')) document.getElementById('moduleImage').value = mod.image_url || mod.thumbnail || '';
  if (document.getElementById('moduleIcon')) document.getElementById('moduleIcon').value = mod.icon || '🔗';
  if (document.getElementById('moduleGridCheck')) document.getElementById('moduleGridCheck').checked = (mod.grid_size === 2 || mod.layout === 'THUMBNAIL_GRID_2');

  // Populate extra inputs
  let extra = {};
  try {
    extra = typeof mod.extra_data === 'string' ? JSON.parse(mod.extra_data || '{}') : (mod.extra_data || {});
  } catch {
    extra = {};
  }
  if (document.getElementById('moduleExtraCode')) document.getElementById('moduleExtraCode').value = extra.code || '';
  if (document.getElementById('moduleExtraDate')) document.getElementById('moduleExtraDate').value = extra.target_date || '';
  if (document.getElementById('moduleExtraCompany')) document.getElementById('moduleExtraCompany').value = extra.company || '';
  if (document.getElementById('moduleExtraPeriod')) document.getElementById('moduleExtraPeriod').value = extra.period || '';
  if (document.getElementById('moduleExtraAuthor')) document.getElementById('moduleExtraAuthor').value = extra.author || '';
  if (document.getElementById('moduleExtraRole')) document.getElementById('moduleExtraRole').value = extra.role || '';
  if (document.getElementById('moduleExtraBtnText')) document.getElementById('moduleExtraBtnText').value = extra.btn_text || '';
  if (document.getElementById('moduleExtraColor')) document.getElementById('moduleExtraColor').value = extra.bg_color || '#fef08a';

  updateModalFieldsForType(type);
  if (modal) modal.style.display = 'flex';
};

const closeModal = () => { if (modal) modal.style.display = 'none'; };
const closeModalBtn = document.getElementById('closeModalBtn');
if (closeModalBtn) closeModalBtn.onclick = closeModal;

const cancelModalBtn = document.getElementById('cancelModalBtn');
if (cancelModalBtn) cancelModalBtn.onclick = closeModal;

if (modal) {
  modal.onclick = (e) => { if (e.target === modal) closeModal(); };
}

// Save Module (Create or Update)
if (moduleForm) {
  moduleForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editModuleId')?.value;
    const type = moduleTypeSelect ? moduleTypeSelect.value : 'url';
    const isGrid = document.getElementById('moduleGridCheck')?.checked || false;

    const extraData = {
      code: document.getElementById('moduleExtraCode')?.value.trim() || '',
      target_date: document.getElementById('moduleExtraDate')?.value.trim() || '',
      company: document.getElementById('moduleExtraCompany')?.value.trim() || '',
      period: document.getElementById('moduleExtraPeriod')?.value.trim() || '',
      author: document.getElementById('moduleExtraAuthor')?.value.trim() || '',
      role: document.getElementById('moduleExtraRole')?.value.trim() || '',
      btn_text: document.getElementById('moduleExtraBtnText')?.value.trim() || '',
      bg_color: document.getElementById('moduleExtraColor')?.value.trim() || '#fef08a'
    };

    const payload = {
      type,
      title: document.getElementById('moduleTitle')?.value.trim() || '',
      url: document.getElementById('moduleUrl')?.value.trim() || '',
      description: document.getElementById('moduleDesc')?.value.trim() || '',
      image_url: document.getElementById('moduleImage')?.value.trim() || '',
      thumbnail: document.getElementById('moduleImage')?.value.trim() || '',
      icon: document.getElementById('moduleIcon')?.value.trim() || '🔗',
      layout: isGrid ? 'THUMBNAIL_GRID_2' : 'BUTTON',
      grid_size: isGrid ? 2 : 1,
      extra_data: JSON.stringify(extraData)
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
        throw new Error(errData.error || 'Blok saxlanılmadı.');
      }

      closeModal();
      showToast(isEdit ? 'Blok yeniləndi!' : 'Yeni blok əlavə edildi!');
      await reloadLinks();
      updateLivePreview();
    } catch (err) {
      alert(err.message);
    }
  });
}

// Toggle Active
window.toggleLinkActive = async (id, nextState) => {
  try {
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
  if (!confirm('Bu bloku silmək istədiyinizə əminsiniz?')) return;
  try {
    currentLinks = currentLinks.filter(l => l.id !== id);
    renderLinks();
    updateLivePreview();

    await fetch(`/api/user/links/${id}`, { method: 'DELETE' });
    showToast('Blok silindi.');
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
function copyHandleLink() {
  if (!currentUser) return;
  const fullUrl = `${window.location.origin}/${currentUser.handle}`;
  navigator.clipboard.writeText(fullUrl).then(() => {
    showToast('Canlı link kopyalandı!');
  });
}
const copyUrlBtn = document.getElementById('copyUrlBtn');
if (copyUrlBtn) copyUrlBtn.onclick = copyHandleLink;

// Logout Button
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
  logoutBtn.onclick = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  };
}

// Initial load
loadData();
