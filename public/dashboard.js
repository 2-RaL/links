import { escapeHtml, readObject, renderUserProfile, safeUrl } from "./profile-renderer.js";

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

// History for Undo / Redo
const styleHistory = [];
let historyIndex = -1;

function pushStyleState() {
  const state = {
    theme: selectedTheme,
    bgMode: selectedBgMode,
    radius: selectedRadius,
    style: selectedStyle,
    showShare: field('showShare').checked,
    font: selectedFont,
    bgColor: document.getElementById('customBgColorText')?.value || '',
    bgGradient: document.getElementById('customGradientCode')?.value || '',
    bgImage: document.getElementById('customBgImage')?.value || '',
    textColor: document.getElementById('customTextColorText')?.value || '',
    cardBg: document.getElementById('customCardBgText')?.value || ''
  };
  if (JSON.stringify(state) === JSON.stringify(styleHistory[historyIndex])) return;
  if (historyIndex < styleHistory.length - 1) {
    styleHistory.splice(historyIndex + 1);
  }
  styleHistory.push(state);
  historyIndex = styleHistory.length - 1;
  updateHistoryButtons();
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

function updateHistoryButtons() {
  field('undoStyleBtn').disabled = historyIndex <= 0;
  field('redoStyleBtn').disabled = historyIndex >= styleHistory.length - 1;
}

function applyStyleState(s) {
  if (!s) return;
  selectedTheme = s.theme;
  selectedBgMode = s.bgMode;
  selectedRadius = s.radius;
  selectedStyle = s.style;
  selectedFont = s.font;
  field('showShare').checked = s.showShare;
  for (const [id, color] of Object.entries({ customBgColorPick: s.bgColor, customTextColorPick: s.textColor, customCardBgPick: s.cardBg })) {
    if (/^#[0-9a-f]{6}$/i.test(color)) field(id).value = color;
  }
  updateHistoryButtons();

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


const field = id => document.getElementById(id);
const value = id => field(id).value.trim();
const socialFields = {
  instagram: 'socInstagram', youtube: 'socYoutube', tiktok: 'socTiktok',
  twitter: 'socTwitter', linkedin: 'socLinkedin', website: 'socWebsite', email: 'socEmail'
};
let deletedLinks = [];
let selectedTab = 'home';
let tabs = [];
let published = false;
let savedPage = '';
let previewFrame = 0;
let pickerCategory = 'all';
const pickerCards = () => document.querySelectorAll('#liinksModulesGrid [data-cat]');

function pageFields() {
  return {
    name: value('profName') || currentUser.name,
    avatar: value('profAvatar'),
    bio: value('profBio'),
    theme: selectedTheme,
    socials: Object.fromEntries(Object.entries(socialFields).map(([key, id]) => [key, value(id)])),
    design: {
      ...currentDesign,
      bgType: selectedBgMode,
      bgColor: value('customBgColorText'),
      bgGradient: value('customGradientCode'),
      bgImage: value('customBgImage'),
      btnRadius: selectedRadius,
      btnStyle: selectedStyle,
      fontFamily: selectedFont,
      customTextColor: value('customTextColorText'),
      customCardBg: value('customCardBgText'),
      announcement: value('announcementText'),
      footer: value('footerCustomText'),
      showShare: field('showShare').checked,
      tabs
    }
  };
}

function updateStatus() {
  field('sidebarUserAvatarLink').href = '/' + currentUser.handle + (published ? '' : '?preview=1');
  const dirty = savedPage !== JSON.stringify({ page: pageFields(), links: currentLinks });
  const status = document.querySelector('.status-live-text');
  const text = !published ? 'Şəxsi qaralama' : dirty ? 'Yayımlanmamış dəyişikliklər' : 'Səhifə yayımdadır';
  if (status.textContent !== text) status.textContent = text;
  document.querySelector('.status-live-dot').classList.toggle('published', published && !dirty);
}

function pairedLines(text) {
  return text.split("\n").map(line => {
    const separator = line.indexOf("|");
    return separator < 0 ? [] : [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
  }).filter(([label, content]) => label && content);
}

function configuredDetails(type) {
  const details = value("moduleDetails");
  const pairs = pairedLines(details);
  if (type === "timeline") return { steps: value('moduleDesc').split('\n').map(step => step.trim()).filter(Boolean) };
  if (type === "faq") return { items: pairs.map(([q, a]) => ({ q, a })) };
  if (type === "folder") return { links: pairs.map(([title, url]) => ({ title, url: safeUrl(url, "") })).filter(link => link.url) };
  if (type === "follow") return Object.fromEntries(["instagram", "tiktok", "twitter"].map(key =>
    [key, safeUrl(pairs.find(([label]) => label.toLowerCase() === key)?.[1], "")]));
  if (type === "instagram") return { photos: [...new Set([value("moduleImage"), ...details.split("\n")].map(url => safeUrl(url, "")).filter(Boolean))].slice(0, 3) };
  if (type === "donate") return { paypal: safeUrl(details, "") };
  if (type === "testimonials") return { rating: Number(value("moduleRating")) };
  return {};
}

function modulePayload() {
  const id = value('editModuleId');
  const previous = currentLinks.find(link => String(link.id) === id);
  const isGrid = field('moduleGridCheck').checked;
  const type = moduleTypeSelect.value;
  return {
    type,
    title: value('moduleTitle'),
    url: value("moduleUrl") || (type === "instagram" && /^[\w.]+$/.test(value("moduleTitle").replace(/^@/, ""))
      ? "https://www.instagram.com/" + value("moduleTitle").replace(/^@/, "") + "/" : ""),
    description: value('moduleDesc'),
    image_url: value('moduleImage'),
    thumbnail: value('moduleImage'),
    icon: value('moduleIcon') || '🔗',
    layout: isGrid ? 'THUMBNAIL_GRID_2' : 'BUTTON',
    grid_size: isGrid ? 2 : 1,
    extra_data: JSON.stringify({
      ...readObject(previous?.extra_data),
      ...configuredDetails(type),
      tab: selectedTab,
      code: value('moduleExtraCode'),
      target_date: field('moduleExtraDate').value && Number.isFinite(new Date(value('moduleExtraDate')).getTime()) ? new Date(value('moduleExtraDate')).toISOString() : '',
      company: value('moduleExtraCompany'),
      period: value('moduleExtraPeriod'),
      author: value('moduleExtraAuthor'),
      role: value('moduleExtraRole'),
      btn_text: value('moduleExtraBtnText'),
      bg_color: value('moduleExtraColor')
    })
  };
}

function updateLivePreview() {
  if (!currentUser) return;
  cancelAnimationFrame(previewFrame);
  previewFrame = requestAnimationFrame(() => {
    const page = pageFields();
    let links = currentLinks;
    if (modal.style.display === 'flex') {
      const id = Number(value('editModuleId'));
      const draft = modulePayload();
      links = id ? links.map(link => link.id === id ? { ...link, ...draft } : link)
        : draft.title || draft.url || draft.description || draft.image_url || value("moduleDetails") || draft.type === "divider"
          ? [...links, { ...draft, active: 1 }] : links;
    }
    const iframe = field('previewIframe');
    const html = renderUserProfile(currentUser, page, links, false, true, selectedTab);
    if (iframe.srcdoc !== html) {
      const scrollTop = iframe.contentWindow?.scrollY || 0;
      iframe.onload = () => iframe.contentWindow.scrollTo(0, scrollTop);
      iframe.srcdoc = html;
    }
    updateStatus();
  });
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
    if (!res.ok) throw new Error('Redaktor yüklənmədi.');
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

    deletedLinks = data.deletedLinks || [];
    published = data.published;
    tabs = Array.isArray(currentDesign.tabs) ? currentDesign.tabs : [];
    field('announcementText').value = currentDesign.announcement || '';
    field('footerCustomText').value = currentDesign.footer || '';
    field('showShare').checked = currentDesign.showShare !== false;
    renderTabs();
    field('publishBtn').disabled = false;

    // Top status displays
    const fullHandle = `${location.host}/${currentUser.handle}`;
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

    const socials = readObject(currentProfile.socials);
    for (const [key, id] of Object.entries(socialFields)) field(id).value = socials[key] || "";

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

    if (currentDesign.customTextColor && document.getElementById('customTextColorText')) {
      document.getElementById('customTextColorText').value = currentDesign.customTextColor;
      if (document.getElementById('customTextColorPick')) document.getElementById('customTextColorPick').value = currentDesign.customTextColor;
    }
    if (currentDesign.customCardBg && document.getElementById('customCardBgText')) {
      document.getElementById('customCardBgText').value = currentDesign.customCardBg;
      if (document.getElementById('customCardBgPick')) document.getElementById('customCardBgPick').value = currentDesign.customCardBg;
    }

    savedPage = data.hasUnpublishedChanges ? '' : JSON.stringify({ page: pageFields(), links: currentLinks });
    pushStyleState();
    renderLinks();
    updateLivePreview();
  } catch (err) {
    showToast(err.message);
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
  btnMobile.setAttribute('aria-pressed', String(mode === 'mobile'));
  btnDesktop.setAttribute('aria-pressed', String(mode === 'desktop'));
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


async function requestJson(url, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Əməliyyat tamamlanmadı.');
  return data;
}

function renderTabs() {
  field('renameTabBtn').hidden = selectedTab === 'home';
  field('editorTab').replaceChildren(...[{ id: 'home', title: 'Ana səhifə' }, ...tabs]
    .map(tab => new Option(tab.title, tab.id, false, selectedTab === tab.id)));
}

field('editorTab').onchange = event => {
  selectedTab = event.target.value;
  field('renameTabBtn').hidden = selectedTab === 'home';
  renderLinks();
  updateLivePreview();
};

window.openAddTabPrompt = async () => {
  if (!currentUser) return;
  const title = prompt('Yeni bölmənin adı')?.trim().slice(0, 60);
  if (!title) return;
  const tab = { id: Array.from(crypto.getRandomValues(new Uint32Array(2))).join('-'), title };
  const nextTabs = [...tabs, tab];
  try {
    await requestJson('/api/user/profile', 'POST', { design: { tabs: nextTabs } });
    tabs = nextTabs;
    selectedTab = tab.id;
    renderTabs();
    renderLinks();
    updateLivePreview();
  } catch (err) { showToast(err.message); }
};

window.renameSelectedTab = async () => {
  const tab = tabs.find(item => item.id === selectedTab);
  if (!tab) return;
  const title = prompt("Bölmənin yeni adı", tab.title)?.trim().slice(0, 60);
  if (!title || title === tab.title) return;
  const button = field("renameTabBtn");
  button.disabled = true;
  try {
    const next = tabs.map(item => item.id === tab.id ? { ...item, title } : item);
    await requestJson("/api/user/profile", "POST", { design: { tabs: next } });
    tabs = next;
    renderTabs();
    updateLivePreview();
  } catch (err) { showToast(err.message); }
  finally { button.disabled = false; }
};

function openLibrary(title, items, empty) {
  field('libraryTitle').textContent = title;
  const list = field('libraryItems');
  list.replaceChildren(...items);
  if (!items.length) list.textContent = empty;
  if (!field('studioLibrary').open) field('studioLibrary').showModal();
}

window.openDeletedBlocks = () => {
  openLibrary('Silinmiş bloklar', deletedLinks.map(link => {
    const row = document.createElement('div');
    row.className = 'library-row';
    row.append(link.title || 'Başlıqsız blok');
    const restore = document.createElement('button');
    restore.type = 'button';
    restore.className = 'bottom-util-btn';
    restore.textContent = 'Bərpa et';
    restore.onclick = async () => {
      restore.disabled = true;
      try {
        await requestJson('/api/user/links/' + link.id, 'PUT', { restore: true });
        await reloadLinks();
        openDeletedBlocks();
        showToast('Blok bərpa edildi.');
      } catch (err) { restore.disabled = false; showToast(err.message); }
    };
    row.append(restore);
    return row;
  }), 'Silinmiş blok yoxdur.');
};

window.openMediaGallery = () => {
  const urls = [...new Set([value('profAvatar'), value('customBgImage'),
    ...currentLinks.map(link => link.image_url || link.thumbnail)].map(url => safeUrl(url, '')).filter(Boolean))];
  openLibrary('Media qalereyası', urls.map(url => {
    const button = document.createElement('button');
    button.className = 'library-media';
    const image = new Image();
    image.src = url;
    image.alt = 'Bu şəkli bloka əlavə et';
    button.append(image);
    button.onclick = () => {
      field('studioLibrary').close();
      openCreateModal('image');
      field('moduleImage').value = url;
      updateLivePreview();
    };
    return button;
  }), 'Qalereyada hələ şəkil yoxdur.');
  const add = document.createElement('button');
  add.textContent = 'URL ilə şəkil əlavə et';
  add.className = 'bottom-util-btn';
  add.onclick = () => { field('studioLibrary').close(); openCreateModal('image'); };
  field('libraryItems').append(add);
};

window.handleQuickPasteKey = event => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  const query = event.target.value.trim();
  if (!query) return;
  let url;
  try { url = new URL(query.includes('://') ? query : 'https://' + query); } catch {}
  if (!url || !/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) {
    openAddBlockPicker();
    field('filterModuleSearch').value = query;
    filterAddBlockCards(query);
    return;
  }
  const domain = url.hostname.replace(/^www\./, '');
  const type = ['youtube.com', 'youtu.be', 'vimeo.com'].includes(domain) ? 'video'
    : ['open.spotify.com', 'soundcloud.com'].includes(domain) ? 'audio'
      : domain === 'instagram.com' ? 'instagram' : 'url';
  openCreateModal(type);
  field('moduleUrl').value = url.href;
  field('moduleTitle').value = domain;
  event.target.value = '';
  updateLivePreview();
};

window.handlePublishClick = async () => {
  if (!currentUser || changingLinks || field('saveModuleBtn').disabled || modal.style.display === 'flex') return;
  const button = field('publishBtn');
  button.disabled = true;
  const page = pageFields();
  const links = currentLinks;
  try {
    await requestJson('/api/user/publish', 'POST', page);
    published = true;
    savedPage = JSON.stringify({ page, links });
    updateLivePreview();
    showToast('Səhifə yayımlandı.');
  } catch (err) { showToast(err.message); }
  finally { button.disabled = false; }
};

async function saveDraft(payload, button) {
  if (!currentUser || button?.disabled) return;
  if (button) button.disabled = true;
  try {
    await requestJson('/api/user/profile', 'POST', payload);
    updateLivePreview();
    showToast('Qaralama saxlanıldı.');
  } catch (err) { showToast(err.message); }
  finally { if (button) button.disabled = false; }
}

field('designForm').onsubmit = event => {
  event.preventDefault();
  const { design, theme } = pageFields();
  saveDraft({ design, theme }, field('saveDesignBtn'));
};
field('profileForm').onsubmit = event => {
  event.preventDefault();
  const { name, bio, avatar } = pageFields();
  saveDraft({ name, bio, avatar }, field('saveProfileBtn'));
};
window.saveSocialsQuick = button => saveDraft({ socials: pageFields().socials }, button);
window.saveAnnouncementQuick = button => saveDraft({ design: { announcement: value('announcementText') } }, button);
window.saveFooterQuick = button => saveDraft({ design: { footer: value('footerCustomText') } }, button);

document.querySelectorAll('.left-pane-inner input, .left-pane-inner textarea, #designForm input').forEach(input => {
  input.addEventListener('input', () => {
    if (input.id === 'profAvatar') {
      const avatar = safeUrl(input.value, '/assets/avatar-donika.parker.jpg');
      field('accHeaderAvatarThumb').src = avatar;
      field('headerUserAvatar').src = avatar;
    }
    updateLivePreview();
  });
});
field('designForm').addEventListener('change', event => {
  if (event.target.matches('input')) {
    pushStyleState();
    updateLivePreview();
  }
});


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
  const list = currentLinks.filter(link => (readObject(link.extra_data).tab || 'home') === selectedTab);
  if (badge) badge.textContent = list.length;
  field('deletedCount').textContent = deletedLinks.length || '';

  if (!container) return;

  if (!list.length) {
    container.innerHTML = '<div style="text-align:center;padding:24px 12px;color:#94a3b8;font-size:13px;background:#fafafc;border-radius:12px;border:1px dashed #cbd5e1;">Hələ heç bir blok əlavə etməmisiniz. Yuxarıdakı "Add block" düyməsindən istifadə edin!</div>';
    return;
  }

  container.innerHTML = list.map((l, idx) => {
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

    const img = safeUrl(l.image_url || l.thumbnail, '');
    const iconDisplay = img
      ? `<img src="${escapeHtml(img)}" alt="" onerror="this.onerror=null;this.src='/assets/iiamj-post1.png';">`
      : escapeHtml(l.icon || defaultIcon);

    const titleDisplay = escapeHtml(l.title || (type === 'divider' ? 'Ayırıcı Xətt' : l.url || 'Blok'));
    const urlDisplay = l.url ? escapeHtml(l.url) : (l.description ? escapeHtml(l.description) : '');

    return `
      <div class="dash-link-card ${l.active ? '' : 'inactive'}" data-id="${l.id}">
        <div class="dash-link-left">
          <div class="dash-reorder-btns">
            <button class="reorder-btn" onclick="moveModule(${l.id}, -1)" ${idx === 0 ? 'disabled style="opacity:0.3;"' : ''} title="Yuxarı">▲</button>
            <button class="reorder-btn" onclick="moveModule(${l.id}, 1)" ${idx === list.length - 1 ? 'disabled style="opacity:0.3;"' : ''} title="Aşağı">▼</button>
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


window.moveModule = async (id, direction) => {
  const group = currentLinks.filter(link => (readObject(link.extra_data).tab || 'home') === selectedTab);
  const target = group[group.findIndex(link => link.id === id) + direction];
  if (!target) return;
  const order = currentLinks.map(link => link.id === id ? target.id : link.id === target.id ? id : link.id);
  await changeLinks('/api/user/links/reorder', 'POST', { order });
};


// ==========================================================================
// Add Block Modal Picker Functions
// ==========================================================================
window.openAddBlockPicker = () => {
  const modal = field('addBlockModal');
  modal.style.display = 'flex';
  field('filterModuleSearch').value = '';
  filterAddBlockCat('all', modal.querySelector('.cat-pill'));
  field('filterModuleSearch').focus();
};

window.closeAddBlockPicker = () => {
  const modal = document.getElementById('addBlockModal');
  if (modal) modal.style.display = 'none';
};

window.selectBlockFromPicker = (type) => {
  closeAddBlockPicker();
  if (type === 'tabs') openAddTabPrompt();
  else openCreateModal(type);
};

window.filterAddBlockCards = query => {
  const term = query.toLowerCase().trim();
  let visible = 0;
  pickerCards().forEach(card => {
    const matches = (pickerCategory === 'all' || card.dataset.cat === pickerCategory)
      && card.textContent.toLowerCase().includes(term);
    card.style.display = matches ? 'flex' : 'none';
    visible += Number(matches);
  });
  field('pickerEmpty').hidden = visible > 0;
};

window.filterAddBlockCat = (category, button) => {
  pickerCategory = category;
  document.querySelectorAll('.picker-cat-pills .cat-pill').forEach(pill => pill.classList.toggle('active', pill === button));
  filterAddBlockCards(value('filterModuleSearch'));
};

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

const detailLabels = {
  faq: "Hər sətrə bir sual və cavab yazın · Sual | Cavab",
  folder: "Hər sətrə bir keçid yazın · Başlıq | https://...",
  follow: "Sosial keçidlər · instagram | https://... (ayrı sətirlərdə tiktok və twitter)",
  instagram: "Post şəkillərinin URL-ləri · hər sətrə bir URL",
  donate: "PayPal keçidi (istəyə bağlı)"
};

function updateModalFieldsForType(type) {
  field("moduleDetailsGroup").hidden = !detailLabels[type];
  field("moduleDetailsLabel").textContent = detailLabels[type] || "";
  field("moduleRatingGroup").hidden = type !== "testimonials";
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
  if (urlInput) {
    urlInput.required = false;
    urlInput.type = type === 'email' ? 'email' : 'url';
  }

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
    if (lblTitle) lblTitle.textContent = "Bölmə başlığı";
    if (type === "divider") fGroupTitle.style.display = "none";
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
    if (moduleTypeSelect.value === 'tabs' && !value('editModuleId')) {
      closeModal();
      openAddTabPrompt();
      return;
    }
    updateModalFieldsForType(moduleTypeSelect.value);
  });
}

window.openCreateModal = (type = 'url', isGrid = false) => {
  const modalHeading = document.getElementById('modalHeading');
  if (modalHeading) modalHeading.textContent = 'Yeni Blok Əlavə Et';
  moduleForm.reset();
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
  (fGroupTitle.style.display === 'none' ? moduleTypeSelect : field('moduleTitle')).focus();
  updateLivePreview();
};

window.editModule = (id) => {
  const mod = currentLinks.find(l => l.id === id);
  if (!mod) return;
  const modalHeading = document.getElementById('modalHeading');
  if (modalHeading) modalHeading.textContent = 'Bloku Redaktə Et';
  if (document.getElementById('editModuleId')) document.getElementById('editModuleId').value = mod.id;
  
  const type = !mod.type || mod.type === 'link' ? 'url' : mod.type;
  if (moduleTypeSelect) moduleTypeSelect.value = type;
  if (document.getElementById('moduleTitle')) document.getElementById('moduleTitle').value = mod.title || '';
  if (document.getElementById('moduleUrl')) document.getElementById('moduleUrl').value = type === 'email' ? (mod.url || '').replace(/^mailto:/i, '') : mod.url || '';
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
  const date = new Date(extra.target_date || "");
  field("moduleExtraDate").value = Number.isFinite(date.getTime()) ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
  const asLines = (items, getLabel, getContent) => (Array.isArray(items) ? items : []).filter(Boolean).map(item => getLabel(item) + " | " + getContent(item)).join("\n");
  if (type === 'timeline' && extra.steps?.length) field('moduleDesc').value = extra.steps.map(step => typeof step === 'string' ? step : step?.text || step?.title || '').join('\n');
  field("moduleDetails").value = ({
    faq: asLines(extra.items, item => item.q || item.question, item => item.a || item.answer) || (mod.description ? (mod.title || 'Sual') + ' | ' + mod.description : ''),
    folder: asLines(extra.links, item => item.title, item => item.url),
    follow: ["instagram", "tiktok", "twitter"].filter(key => extra[key]).map(key => key + " | " + extra[key]).join("\n"),
    donate: extra.paypal || "",
    instagram: Array.isArray(extra.photos) ? extra.photos.join("\n") : ""
  })[type] || "";
  field("moduleRating").value = String(extra.rating || 5);
  if (document.getElementById('moduleExtraCompany')) document.getElementById('moduleExtraCompany').value = extra.company || '';
  if (document.getElementById('moduleExtraPeriod')) document.getElementById('moduleExtraPeriod').value = extra.period || '';
  if (document.getElementById('moduleExtraAuthor')) document.getElementById('moduleExtraAuthor').value = extra.author || '';
  if (document.getElementById('moduleExtraRole')) document.getElementById('moduleExtraRole').value = extra.role || '';
  if (document.getElementById('moduleExtraBtnText')) document.getElementById('moduleExtraBtnText').value = extra.btn_text || '';
  if (document.getElementById('moduleExtraColor')) document.getElementById('moduleExtraColor').value = extra.bg_color || '#fef08a';

  updateModalFieldsForType(type);
  if (modal) modal.style.display = 'flex';
  field('moduleTitle').focus();
  updateLivePreview();
};

const closeModal = () => { modal.style.display = 'none'; updateLivePreview(); };
const closeModalBtn = document.getElementById('closeModalBtn');
if (closeModalBtn) closeModalBtn.onclick = closeModal;

const cancelModalBtn = document.getElementById('cancelModalBtn');
if (cancelModalBtn) cancelModalBtn.onclick = closeModal;

if (modal) {
  modal.onclick = (e) => { if (e.target === modal) closeModal(); };
}


moduleForm.addEventListener('input', updateLivePreview);
moduleForm.addEventListener('change', updateLivePreview);
moduleForm.onsubmit = async event => {
  event.preventDefault();
  const id = value('editModuleId');
  const payload = modulePayload();
  const details = readObject(payload.extra_data);
  if (payload.type !== 'divider' && !payload.title && !payload.description && !payload.url && !payload.image_url && !value('moduleDetails')) {
    return showToast('Blokun məzmununu daxil edin.');
  }
  if (['url', 'link', 'video', 'audio', 'instagram', 'booking', 'file', 'embed'].includes(payload.type) && !safeUrl(payload.url, '')) {
    return showToast('Etibarlı keçid daxil edin.');
  }
  if (payload.type === "discount" && !details.code) return showToast("Endirim kodunu daxil edin.");
  if (payload.type === "faq" && !details.items.length) return showToast("Ən azı bir sual və cavab daxil edin.");
  if (payload.type === "follow" && ![payload.url, details.instagram, details.tiktok, details.twitter].some(url => safeUrl(url, ""))) return showToast("Sosial şəbəkə keçidi daxil edin.");
  if (payload.type === "donate" && ![payload.url, details.paypal].some(url => safeUrl(url, ""))) return showToast("İanə keçidini daxil edin.");
  if (payload.type === "countdown" && !value('moduleExtraDate')) return showToast('Tarix və saatı seçin.');
  if (['image', 'card', 'banner'].includes(payload.type) && !safeUrl(payload.image_url, '')) return showToast('Şəklin URL-ni daxil edin.');
  const button = field('saveModuleBtn');
  button.disabled = true;
  try {
    await requestJson(id ? '/api/user/links/' + id : '/api/user/links', id ? 'PUT' : 'POST', payload);
    await reloadLinks();
    closeModal();
    showToast('Blok qaralamada saxlanıldı.');
  } catch (err) { showToast(err.message); }
  finally { button.disabled = false; }
};

let changingLinks = false;
async function changeLinks(url, method, body, message) {
  if (changingLinks) return;
  changingLinks = true;
  try {
    await requestJson(url, method, body);
    await reloadLinks();
    if (message) showToast(message);
  } catch (err) { showToast(err.message); }
  finally { changingLinks = false; }
}

window.toggleLinkActive = (id, active) => changeLinks('/api/user/links/' + id, 'PUT', { active });
window.deleteLink = id => changeLinks('/api/user/links/' + id, 'DELETE', undefined, 'Blok silinmiş bloklara köçürüldü.');

async function reloadLinks() {
  const data = await requestJson('/api/user/data');
  currentLinks = data.links;
  deletedLinks = data.deletedLinks;
  renderLinks();
  updateLivePreview();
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
    try {
      await requestJson('/api/auth/logout', 'POST');
      window.location.href = '/';
    } catch (err) { showToast(err.message); }
  };
}


window.updateLivePreview = updateLivePreview;
window.copyHandleLink = copyHandleLink;
window.sharePage = async () => {
  if (!currentUser) return;
  if (!navigator.share) return copyHandleLink();
  try {
    await navigator.share({ url: location.origin + '/' + currentUser.handle });
  } catch (err) {
    if (err.name !== 'AbortError') copyHandleLink();
  }
};
const sidebarButtons = [...document.querySelectorAll(".sidebar-nav-btn")];

function menuButton(label, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "bottom-util-btn";
  button.textContent = label;
  button.onclick = action;
  return button;
}

function activateEditor(pane, target) {
  document.body.dataset.pane = pane;
  for (const button of sidebarButtons) {
    const active = button.dataset.pane === pane;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  }
  field(target).focus();
}

async function openSubmissions(view) {
  const audience = view === "audience";
  const title = audience ? "Auditoriya" : "Forma müraciətləri";
  const status = document.createElement("p");
  status.textContent = "Yüklənir…";
  openLibrary(title, [status], "");
  try {
    const { submissions } = await requestJson("/api/user/submissions?view=" + view);
    const rows = submissions.map(item => {
      const row = document.createElement("p");
      row.className = "submission-row";
      row.textContent = [item.name, item.email, item.message].filter(Boolean).join(" · ");
      return row;
    });
    if (field("studioLibrary").open && field("libraryTitle").textContent === title) {
      openLibrary(title, rows, audience ? "Hələ abunəçi yoxdur." : "Hələ müraciət yoxdur.");
    }
  } catch (err) { status.textContent = err.message; }
}

function openMenuSearch() {
  const input = document.createElement("input");
  input.type = "search";
  input.className = "studio-input";
  input.placeholder = "Menyu əməliyyatını axtar";
  input.setAttribute("aria-label", input.placeholder);
  const results = document.createElement("div");
  results.className = "sidebar-search-results";
  const refresh = () => {
    const query = input.value.trim().toLocaleLowerCase("az");
    const matches = sidebarButtons.filter(button => button.dataset.pane !== "search" && button.title.toLocaleLowerCase("az").includes(query));
    results.replaceChildren(...matches.map(button => menuButton(button.title, () => {
      field("studioLibrary").close();
      button.click();
    })));
    if (!matches.length) results.textContent = "Uyğun əməliyyat tapılmadı.";
  };
  input.oninput = refresh;
  input.onkeydown = event => { if (event.key === "Enter") results.querySelector("button")?.click(); };
  openLibrary("Menyu axtarışı", [input, results], "");
  refresh();
  input.focus();
}

const sidebarActions = {
  search: openMenuSearch,
  home: () => openLibrary("İdarəetmə paneli", [
    menuButton("Səhifəni redaktə et", () => { field("studioLibrary").close(); sidebarActions.blocks(); }),
    menuButton("Profilə bax", () => { field("studioLibrary").close(); field("sidebarUserAvatarLink").click(); })
  ], ""),
  blocks: () => activateEditor("blocks", "quickPasteInput"),
  styles: () => activateEditor("styles", "searchStylesInput"),
  profiles: () => { field("accHeader").open = true; activateEditor("blocks", "profName"); },
  settings: () => openLibrary("Ayarlar", [
    menuButton("Profil məlumatları", () => { field("studioLibrary").close(); sidebarActions.profiles(); }),
    menuButton("Sosial şəbəkələr", () => { field("studioLibrary").close(); field("accSocials").open = true; activateEditor("blocks", "socInstagram"); }),
    menuButton("Görünüş və paylaşım", () => { field("studioLibrary").close(); sidebarActions.styles(); })
  ], ""),
  audience: () => openSubmissions("audience"),
  forms: () => openSubmissions("forms"),
  mockups: () => openLibrary("Cihaz önizləməsi", [
    ...[["Mobil", "mobile"], ["Masaüstü", "desktop"]].map(([label, mode]) => menuButton(label, () => {
      window.switchDeviceView(mode);
      field("studioLibrary").close();
    }))
  ], ""),
  print: () => {
    const preview = field("previewIframe").contentWindow;
    if (preview) { preview.focus(); preview.print(); }
  },
  analytics: async () => {
    const metrics = document.createElement("p");
    metrics.textContent = "Statistika yüklənir…";
    openLibrary("Statistika", [metrics], "");
    try {
      const { views, daily, submissions } = await requestJson("/api/user/analytics");
      const count = new Intl.NumberFormat("az");
      metrics.textContent = count.format(views) + " baxış · son 30 gündə " +
        count.format(daily.reduce((sum, entry) => sum + entry.total, 0)) + " baxış · " + count.format(submissions) + " müraciət";
    } catch (err) { metrics.textContent = err.message; }
  }
};

for (const button of sidebarButtons) button.onclick = () => {
  if (currentUser) sidebarActions[button.dataset.pane]();
};
document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && currentUser) {
    event.preventDefault();
    openMenuSearch();
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeModal();
    closeAddBlockPicker();
  }
});
field('addBlockModal').onclick = event => {
  if (event.target === field('addBlockModal')) closeAddBlockPicker();
};

// Initial load
loadData();
