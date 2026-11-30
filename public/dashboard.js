import { appearanceDefaults, appearanceColor, appearanceGradient, appearanceImage, gradientPresets } from "/profile-appearance.js";
import { urlLayouts, urlStyleFields, normalizeUrlBlock, normalizeUrlStyles, imageLayouts, normalizeImageBlock } from "/url-block-settings.js";
import { instagramUsername, instagramPostUrl } from "/instagram-profile.js";
import { fieldTypes, fieldLimit, normalizeFields } from "/form-fields.js";
import { escapeHtml, readObject, renderUserProfile, safeUrl } from "/profile-renderer.js";

// Current State
let currentUser = null;
let currentProfile = {};
let currentLinks = [];
let currentDesign = {};
let blockClickTotals = {};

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
    field(id).value = colorPickerValue(color) || colorPickerDefaults[id];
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

function configuredDetails(type) {
  if (type === "url") return { urlBlock: readUrlSettings() };
  if (type === "image") return {
    imageBlock: readUrlSettings(),
    images: urlEditorLayout === "single" ? [] : collectionValues().filter(item => imageSource(item.image))
  };
  if (type === "form") return { fields: readFormBuilder() };
  const details = value("moduleDetails");
  if (type === "timeline") return { steps: collectionValues().filter(item => item.title) };
  if (type === "faq") return { items: collectionValues().filter(item => item.q && item.a) };
  if (type === "folder") return { links: collectionValues().filter(item => safeUrl(item.url, "")) };
  if (type === "gallery") return { images: collectionValues().filter(item => imageSource(item.image)), columns: Number(value("galleryColumns")) };
  if (type === "follow") return { instagram: value("followInstagram"), tiktok: value("followTiktok"), twitter: value("followTwitter") };
  if (type === "instagram") return {
    instagramMode: value("instagramMode"),
    posts: collectionValues().filter(item => instagramPostUrl(item.url)).slice(0, 3)
  };
  if (type === "donate") return { paypal: safeUrl(details, "") };
  if (type === "testimonials") return { rating: Number(value("moduleRating")) };
  return {};
}

function modulePayload() {
  const id = value('editModuleId');
  const previous = currentLinks.find(link => String(link.id) === id);
  const type = moduleTypeSelect.value;
  const isGrid = ["card", "banner"].includes(type) && field("moduleGridCheck").checked;
  const username = type === "instagram" ? instagramUsername(value("moduleUrl")) : "";
  return {
    type,
    title: value('moduleTitle'),
    url: type === "instagram" ? (username ? "https://www.instagram.com/" + username + "/" : "") : type === "gallery" ? "" : value("moduleUrl"),
    description: value('moduleDesc'),
    image_url: type === 'gallery' ? '' : value('moduleImage'),
    thumbnail: type === 'gallery' ? '' : value('moduleImage'),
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
      if (["url", "image"].includes(draft.type)) page.design[editorStyleKey(draft.type)] = urlEditorGlobalStyles;
      links = id ? links.map(link => link.id === id ? { ...link, ...draft } : link)
        : draft.title || draft.url || draft.description || draft.image_url || (draft.type === "follow" && ["followInstagram", "followTiktok", "followTwitter"].some(value)) || value("moduleDetails") || collectionValues().some(item => Object.values(item).some(Boolean)) || draft.type === "divider"
          ? [...links, { ...draft, active: 1 }] : links;
    }
    links = links.map(attachInstagramPreview).map(link => ({ ...link, clickTotal: blockClickTotals[link.id] || 0 }));
    refreshInstagramStatus();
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
    blockClickTotals = data.clickTotals || {};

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

    updateAvatarThumbnails(currentProfile.avatar, currentUser.name);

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
      if (document.getElementById('customBgColorPick')) document.getElementById('customBgColorPick').value = colorPickerValue(currentDesign.bgColor) || colorPickerDefaults.customBgColorPick;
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
      if (document.getElementById('customTextColorPick')) document.getElementById('customTextColorPick').value = colorPickerValue(currentDesign.customTextColor) || colorPickerDefaults.customTextColorPick;
    }
    if (currentDesign.customCardBg && document.getElementById('customCardBgText')) {
      document.getElementById('customCardBgText').value = currentDesign.customCardBg;
      if (document.getElementById('customCardBgPick')) document.getElementById('customCardBgPick').value = colorPickerValue(currentDesign.customCardBg) || colorPickerDefaults.customCardBgPick;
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
    const mode = btn.dataset.bgmode;
    if (mode === "color" && !value("customBgColorText")) field("customBgColorText").value = field("customBgColorPick").value || "#ffffff";
    if (mode === "gradient" && !value("customGradientCode")) field("customGradientCode").value = gradientPresets.lavanda;
    switchBgMode(mode);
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
    switchBgMode('theme');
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

function mediaGalleryUrls() {
  return [...new Set([value('profAvatar'), value('customBgImage'),
    ...currentLinks.flatMap(link => [link.image_url || link.thumbnail, ...(Array.isArray(readObject(link.extra_data).images) ? readObject(link.extra_data).images.filter(Boolean).map(item => item.image) : [])])].map(url => safeUrl(url, '')).filter(Boolean))];
}

window.openMediaGallery = () => {
  const urls = mediaGalleryUrls();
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
  field('libraryItems').append(add, menuButton('Çoxlu şəkil əlavə et', () => { field('studioLibrary').close(); openCreateModal('gallery'); }));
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
  if (!checkAppearance()) return;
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
  if (!currentUser || !checkAppearance()) return;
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

function updateAvatarThumbnails(value, name) {
  const url = appearanceImage(value);
  const initial = Array.from(String(name || "L").trim())[0]?.toLocaleUpperCase("az") || "L";
  for (const [imgId, textId] of [["headerUserAvatar", "sidebarAvatarInitial"], ["accHeaderAvatarThumb", "panelAvatarInitial"]]) {
    const img = field(imgId), text = field(textId);
    text.textContent = initial;
    img.hidden = !url;
    text.hidden = Boolean(url);
    img.onerror = () => { img.hidden = true; text.hidden = false; };
    if (url) { if (img.getAttribute("src") !== url) img.src = url; }
    else img.removeAttribute("src");
  }
}

document.querySelectorAll('.left-pane-inner input, .left-pane-inner textarea, #designForm input').forEach(input => {
  input.addEventListener('input', () => {
    if (input.id === "profAvatar" || input.id === "profName") updateAvatarThumbnails(value("profAvatar"), value("profName") || currentUser?.name);
    updateLivePreview();
  });
});
field('designForm').addEventListener('change', event => {
  if (event.target.matches('input')) {
    pushStyleState();
    updateLivePreview();
  }
});


const colorPickerDefaults = { customBgColorPick: "#ffffff", customTextColorPick: "#0f172a", customCardBgPick: "#ffffff" };
function colorPickerValue(color) {
  if (/^#[a-f0-9]{6}$/i.test(color)) return color;
  if (/^#[a-f0-9]{3}$/i.test(color)) return "#" + Array.from(color.slice(1), char => char + char).join("");
  return "";
}

for (const [pick, text] of [["customBgColorPick", "customBgColorText"], ["customTextColorPick", "customTextColorText"], ["customCardBgPick", "customCardBgText"]]) {
  field(pick).addEventListener("input", () => { field(text).value = field(pick).value; updateLivePreview(); });
  field(text).addEventListener("input", () => {
    field(pick).value = colorPickerValue(value(text)) || colorPickerDefaults[pick];
  });
}

function checkAppearance() {
  if (field("appearanceImageUpload").disabled) { showToast("Fon şəkli hələ yüklənir."); return false; }
  const supports = (property, input) => typeof CSS === "undefined" || CSS.supports(property, input);
  const colorOk = input => Boolean(appearanceColor(input) && supports("color", input));
  const fields = [
    ["customBgColorText", selectedBgMode === "color", colorOk, "Etibarlı fon rəngi yazın."],
    ["customGradientCode", selectedBgMode === "gradient", input => appearanceGradient(input) && supports("background-image", input), "Etibarlı qradiyent seçin və ya yazın."],
    ["customBgImage", selectedBgMode === "image", appearanceImage, "Etibarlı fon şəkli seçin."],
    ["customTextColorText", false, colorOk, "Etibarlı mətn rəngi yazın."],
    ["customCardBgText", false, colorOk, "Etibarlı kart fon rəngi yazın."]
  ];
  for (const [id, required, valid, message] of fields) {
    const input = value(id);
    const active = !["customBgColorText", "customGradientCode", "customBgImage"].includes(id) || required;
    if (!active || (!required && !input) || valid(input)) continue;
    field("searchStylesInput").value = "";
    filterStylesMenu();
    field(id).closest("details").open = true;
    activateEditor("styles", id);
    showToast(message);
    return false;
  }
  return true;
}

document.querySelectorAll("[data-gradient]").forEach(button => {
  button.onclick = () => {
    field("customGradientCode").value = gradientPresets[button.dataset.gradient];
    pushStyleState(); updateLivePreview();
  };
});
field("resetAppearance").onclick = () => { applyStyleState(appearanceDefaults); pushStyleState(); };
field("appearanceImageUpload").onchange = async event => {
  const input = event.target, file = input.files[0];
  input.value = "";
  if (!file) return;
  input.disabled = true;
  try {
    field("customBgImage").value = await uploadEditorImage(file);
    switchBgMode("image"); pushStyleState();
    showToast("Fon şəkli əlavə edildi.");
  } catch (error) { showToast(error.message); }
  finally { input.disabled = false; }
};

function filterStylesMenu() {
  const query = value("searchStylesInput").toLocaleLowerCase("az");
  let matches = 0;
  for (const section of document.querySelectorAll(".studio-style-accordion")) {
    const searchable = [section.textContent, ...Array.from(section.querySelectorAll("input"), input => input.placeholder)].join(" ").toLocaleLowerCase("az");
    section.hidden = !searchable.includes(query);
    if (!section.hidden) { matches++; if (query) section.open = true; }
  }
  field("styleSearchEmpty").hidden = matches > 0;
}
field("searchStylesInput").addEventListener("input", filterStylesMenu);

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
    } else if (type === 'gallery') {
      badgeLabel = 'Şəkil qalereyası'; defaultIcon = '▦';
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
  donate: "PayPal keçidi (istəyə bağlı)"
};

function readFormBuilder() {
  return [...field("customFormFields").children].map(row => ({
    label: row.querySelector("[data-field-label]").value,
    type: row.querySelector("select").value,
    required: row.querySelector("[data-field-required]").checked
  }));
}

function addFormBuilderField(config = { label: "", type: "text", required: true }) {
  const container = field("customFormFields");
  if (container.children.length >= fieldLimit) return;
  const row = document.createElement("div");
  row.className = "custom-builder-row";
  const label = document.createElement("input");
  label.dataset.fieldLabel = "";
  label.className = "studio-input";
  label.placeholder = "Sahənin adı";
  label.setAttribute("aria-label", "Sahənin adı");
  label.value = config.label;
  label.maxLength = 120;
  const type = document.createElement("select");
  type.className = "studio-input";
  type.setAttribute("aria-label", "Sahənin növü");
  type.replaceChildren(...Object.entries(fieldTypes).map(([key, text]) => new Option(text, key)));
  type.value = config.type;
  const requiredLabel = document.createElement("label");
  const required = document.createElement("input");
  required.type = "checkbox";
  required.dataset.fieldRequired = "";
  required.checked = config.required;
  requiredLabel.append(required, " Məcburi");
  const remove = menuButton("Sil", () => {
    row.remove();
    field("addFormFieldBtn").disabled = false;
    updateLivePreview();
  });
  remove.setAttribute("aria-label", "Forma sahəsini sil");
  row.append(label, type, requiredLabel, remove);
  container.append(row);
  field("addFormFieldBtn").disabled = container.children.length >= fieldLimit;
  return label;
}

function setFormBuilder(fields) {
  field("customFormFields").replaceChildren();
  field("addFormFieldBtn").disabled = false;
  fields.forEach(config => addFormBuilderField(config));
}

const defaultContactFields = [
  { label: "Ad və soyad", type: "text", required: true },
  { label: "E-poçt", type: "email", required: true },
  { label: "Mesaj", type: "textarea", required: true }
];

field("addFormFieldBtn").onclick = () => addFormBuilderField()?.focus();

const imageCollection = { title: "Şəkillər", fields: [["image", "Şəkil URL-i"], ["caption", "Şəkil etiketi"], ["url", "Klik keçidi (istəyə bağlı)"]] };
const collectionSpecs = {
  image: imageCollection,
  gallery: { title: "Qalereya şəkilləri", fields: [["image", "Şəkil URL-i"], ["caption", "Başlıq (istəyə bağlı)"], ["url", "Klik keçidi (istəyə bağlı)"]] },
  timeline: { title: "Mərhələlər", fields: [["title", "Mərhələ başlığı"], ["date", "Tarix və ya dövr"], ["text", "Təsvir", "textarea"], ["url", "Keçid (istəyə bağlı)"]] },
  faq: { title: "Suallar və cavablar", fields: [["q", "Sual"], ["a", "Cavab", "textarea"]] },
  folder: { title: "Qovluqdakı keçidlər", fields: [["title", "Keçid adı"], ["url", "Keçid URL-i"]] },
  instagram: { title: "Instagram paylaşımları", fields: [["url", "Instagram post və ya Reels keçidi"], ["image", "Üz qabığı URL-i (istəyə bağlı)"]] }
};
const instagramState = new Map();
let collectionType = "";
let collectionRevision = 0;

function imageSource(url) {
  const source = safeUrl(url, "");
  return /^(https?:\/\/|\/)/i.test(source) ? source : "";
}

function collectionValues() {
  return [...field("moduleCollectionRows").children].map(row => Object.fromEntries(
    [...row.querySelectorAll("[data-collection-field]")].map(input => [input.dataset.collectionField, input.value.trim()])
  ));
}

function updateCollectionVisibility(type) {
  const manual = type === "instagram" && value("instagramMode") === "manual";
  field("moduleCollection").hidden = !collectionSpecs[type] || (type === "instagram" && !manual) || (type === "image" && urlEditorLayout === "single");
  field("instagramModeGroup").hidden = type !== "instagram";
  field("galleryColumnsGroup").hidden = type !== "gallery";
  field("galleryUploadLabel").hidden = type !== "gallery";
  field("addCollectionItem").disabled = manual && field("moduleCollectionRows").children.length >= 3;
}

function addCollectionRow(data = {}) {
  const spec = collectionSpecs[collectionType];
  if (!spec) return;
  const list = field("moduleCollectionRows");
  if (collectionType === "instagram" && list.children.length >= 3) return;
  const row = document.createElement("div");
  row.className = "collection-row";
  for (const [key, title, tag] of spec.fields) {
    const input = document.createElement(tag || "input");
    input.className = tag === "textarea" ? "studio-textarea" : "studio-input";
    input.dataset.collectionField = key;
    input.setAttribute("aria-label", title);
    input.placeholder = title;
    input.value = data[key] || "";
    input.maxLength = tag === "textarea" ? 4000 : 2048;
    if (tag === "textarea") input.rows = 2;
    row.append(input);
  }
  const actions = document.createElement("div");
  actions.className = "collection-actions";
  actions.append(
    menuButton("Yuxarı", () => { if (row.previousElementSibling) list.insertBefore(row, row.previousElementSibling); updateLivePreview(); }),
    menuButton("Aşağı", () => { if (row.nextElementSibling) list.insertBefore(row.nextElementSibling, row); updateLivePreview(); }),
    menuButton("Sil", () => { row.remove(); updateCollectionVisibility(collectionType); updateLivePreview(); })
  );
  row.append(actions);
  list.append(row);
  updateCollectionVisibility(collectionType);
  return row.firstElementChild;
}

function setBlockCollection(type, link = {}, extra = {}) {
  collectionType = type;
  collectionRevision++;
  field("moduleCollectionRows").replaceChildren();
  field("collectionStatus").textContent = "";
  field("galleryColumns").value = String([2, 3, 4].includes(extra.columns) ? extra.columns : 2);
  field("instagramMode").value = extra.instagramMode === "manual" ? "manual" : "auto";
  field("instagramFeedStatus").textContent = "";
  if (!collectionSpecs[type]) return;
  field("moduleCollectionLegend").textContent = collectionSpecs[type].title;
  const list = items => Array.isArray(items) ? items.filter(Boolean) : [];
  const entries = ["gallery", "image"].includes(type) ? (list(extra.images).length ? list(extra.images) : type === "image" && (link.grid_size === 2 || link.layout === "THUMBNAIL_GRID_2") && link.image_url ? [{ image: link.image_url, url: link.url }] : [])
    : type === "instagram" ? list(extra.posts)
      : type === "folder" ? list(extra.links)
        : type === "faq" ? (list(extra.items).length ? list(extra.items).map(item => ({ q: item.q || item.question, a: item.a || item.answer })) : link.description ? [{ q: link.title || "Sual", a: link.description }] : [])
          : (list(extra.steps).length ? list(extra.steps) : String(link.description || "").split("\n").filter(Boolean))
            .map(item => typeof item === "string" ? { title: item } : { ...item, title: item.title || item.text, text: item.title ? item.text : "" });
  for (const item of entries.length ? entries : [{}]) addCollectionRow(item);
}

field("addCollectionItem").onclick = () => addCollectionRow()?.focus();
field("switchToGallery").onclick = () => {
  const image = value("moduleImage");
  const caption = value("moduleTitle");
  const url = value("moduleUrl");
  moduleTypeSelect.value = "gallery";
  setBlockCollection("gallery", {}, { images: image ? [{ image, caption, url }] : [] });
  updateModalFieldsForType("gallery");
  updateLivePreview();
};
field("instagramMode").onchange = () => { updateCollectionVisibility(collectionType); updateLivePreview(); };
field("galleryUpload").onchange = async event => {
  const input = event.target;
  const files = [...input.files];
  input.value = "";
  if (!files.length) return;
  const revision = collectionRevision;
  input.disabled = true;
  let added = 0;
  const failures = [];
  try {
    for (const file of files) {
      if (revision !== collectionRevision || modal.style.display !== "flex") break;
      field("collectionStatus").textContent = "Şəkillər yüklənir: " + (added + failures.length) + "/" + files.length;
      try {
        const uploaded = await uploadEditorImage(file);
        if (revision !== collectionRevision || modal.style.display !== "flex") break;
        const onlyRow = field("moduleCollectionRows").firstElementChild;
        if (field("moduleCollectionRows").children.length === 1 && !Object.values(collectionValues()[0]).some(Boolean)) onlyRow.remove();
        addCollectionRow({ image: uploaded });
        added++;
        updateLivePreview();
      } catch (err) { failures.push(file.name + " — " + err.message); }
    }
    if (revision === collectionRevision) field("collectionStatus").textContent = added + " şəkil əlavə edildi. " + failures.join(" · ");
  } finally { input.disabled = false; }
};

function attachInstagramPreview(link) {
  if (link.type !== "instagram" || readObject(link.extra_data).instagramMode === "manual") return link;
  const username = instagramUsername(link.url || link.title);
  if (!username) return link;
  let state = instagramState.get(username);
  if (!state) {
    state = { status: "loading", posts: [] };
    instagramState.set(username, state);
    setTimeout(async () => {
      const saved = currentLinks.some(item => item.type === "instagram" && item.active && readObject(item.extra_data).instagramMode !== "manual" && instagramUsername(item.url || item.title) === username);
      const editing = modal.style.display === "flex" && moduleTypeSelect.value === "instagram" && value("instagramMode") === "auto" && instagramUsername(value("moduleUrl")) === username;
      if (!currentUser || (!saved && !editing)) { instagramState.delete(username); return; }
      try { Object.assign(state, await requestJson("/api/user/instagram?profile=" + encodeURIComponent(username))); }
      catch { state.status = "unavailable"; }
      updateLivePreview();
    }, 250);
  }
  return { ...link, instagramPosts: state.posts };
}

function refreshInstagramStatus() {
  if (collectionType !== "instagram" || modal.style.display !== "flex" || value("instagramMode") !== "auto") return;
  const username = instagramUsername(value("moduleUrl"));
  const feed = instagramState.get(username);
  const messages = { unconfigured: "Avtomatik paylaşımlar üçün serverdə Meta bağlantısı tələb olunur.", unavailable: "Bu profildən postları gətirmək mümkün olmadı.", loading: "Instagram paylaşımları yüklənir…" };
  const status = !username ? "Instagram profil linkini və ya istifadəçi adını yazın."
    : feed?.status === "ready" ? (feed.posts.length ? feed.posts.length + " paylaşım tapıldı." : "Paylaşım tapılmadı.")
      : messages[feed?.status] || messages.loading;
  const announcement = field("instagramFeedStatus");
  if (announcement.textContent !== status) announcement.textContent = status;
}

const urlLayoutLabels = ["Sadə", "Mini şəkil", "Örtük", "Üst şəkil", "Kvadrat", "Geniş kart"];
let urlEditorLayout = "simple";
let urlEditorGlobalStyles = {};
let urlEditorLocalStyles = {};
let urlStylesChanged = false;
let urlEditorZone = "Asia/Baku";
let hasUrlGatePassword = false;
let imageBusy = false;
let blockEditorSession = 0;
const editorStyleKey = type => type === "image" ? "imageBlockStyles" : "urlBlockStyles";

function makeLayoutButtons(layouts, labels) {
  return layouts.map((layout, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "url-layout-button";
  button.dataset.layout = layout;
  const icon = document.createElement("span");
  icon.setAttribute("aria-hidden", "true");
  button.append(icon, labels[index]);
  button.onclick = () => {
    if (imageLayouts.includes(layout)) {
      if (layout === "single" && !value("moduleImage")) field("moduleImage").value = collectionValues().find(item => imageSource(item.image))?.image || "";
      if (layout !== "single" && urlEditorLayout === "single" && imageSource(value("moduleImage")) && !collectionValues().some(item => item.image)) {
        field("moduleCollectionRows").replaceChildren();
        addCollectionRow({ image: value("moduleImage"), url: value("moduleUrl") });
      }
    }
    urlEditorLayout = layout;
    syncUrlLayout();
    updateLivePreview();
  };
  return button;
  });
}
const layoutButtons = makeLayoutButtons(urlLayouts, urlLayoutLabels);
const imageLayoutButtons = makeLayoutButtons(imageLayouts, ["Tək şəkil", "Grid", "Karusel"]);
field("urlLayoutOptions").replaceChildren(...layoutButtons);
field("imageLayoutOptions").replaceChildren(...imageLayoutButtons);

const scheduleDays = ["B", "Be", "Ça", "Ç", "Ca", "C", "Ş"].map((text, day) => {
  const name = ["Bazar", "Bazar ertəsi", "Çərşənbə axşamı", "Çərşənbə", "Cümə axşamı", "Cümə", "Şənbə"][day];
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("aria-label", name);
  label.title = name;
  label.append(input, text);
  field("urlScheduleDays").append(label);
  return input;
});

const styleControls = Object.entries(urlStyleFields).map(([key, spec]) => {
  const row = document.createElement("div");
  row.className = "url-style-row";
  row.dataset.property = key;
  const label = document.createElement("label");
  const input = document.createElement(spec.type === "select" ? "select" : "input");
  if (spec.type === "select") input.replaceChildren(...Object.entries(spec.options).map(([id, name]) => new Option(name, id)));
  else input.type = spec.type;
  if (spec.type === "range") { input.min = spec.min; input.max = spec.max; }
  const amount = document.createElement("output");
  const scope = document.createElement("button");
  scope.type = "button";
  scope.className = "url-style-scope";
  const display = () => {
    const own = Object.hasOwn(urlEditorLocalStyles, key);
    const value = own ? urlEditorLocalStyles[key] : urlEditorGlobalStyles[key] ?? spec.default;
    if (spec.type === "checkbox") input.checked = value; else input.value = value;
    amount.textContent = spec.unit ? value + " " + spec.unit : "";
    scope.textContent = own ? "Fərdi" : "Ümumi";
    scope.setAttribute("aria-pressed", String(own));
    scope.setAttribute("aria-label", spec.label + (own ? " üçün ümumi üsluba keç" : " üçün fərdi üsluba keç"));
  };
  const change = () => {
    const value = spec.type === "checkbox" ? input.checked : spec.type === "range" ? Number(input.value) : input.value;
    if (Object.hasOwn(urlEditorLocalStyles, key)) urlEditorLocalStyles[key] = value;
    else { urlEditorGlobalStyles[key] = value; urlStylesChanged = true; }
    display();
    updateLivePreview();
  };
  input.addEventListener("input", change);
  input.addEventListener("change", change);
  scope.onclick = () => {
    if (Object.hasOwn(urlEditorLocalStyles, key)) delete urlEditorLocalStyles[key];
    else urlEditorLocalStyles[key] = urlEditorGlobalStyles[key] ?? spec.default;
    display(); updateLivePreview();
  };
  label.append(spec.label, input, amount);
  row.append(label, scope);
  field("urlStyleRows").append(row);
  return display;
});

function syncUrlLayout() {
  const type = moduleTypeSelect.value;
  if (type === "url") fGroupImage.style.display = urlEditorLayout === "simple" ? "none" : "block";
  if (type === "image") {
    const single = urlEditorLayout === "single";
    modal.classList.toggle("image-click-disabled", field("imageDisableClick").checked);
    fGroupGrid.style.display = "none";
    fGroupDesc.style.display = "none";
    lblTitle.textContent = single ? "Şəkil etiketi (istəyə bağlı)" : "Blok başlığı (istəyə bağlı)";
    lblImage.textContent = "Şəkil URL-i";
    fGroupImage.style.display = single ? "block" : "none";
    fGroupUrl.style.display = single && !field("imageDisableClick").checked ? "block" : "none";
    field("imageColumnsInspector").hidden = urlEditorLayout !== "grid";
    field("imageModeUpload").multiple = !single;
    updateCollectionVisibility("image");
  }
  for (const button of [...layoutButtons, ...imageLayoutButtons]) button.setAttribute("aria-pressed", String(button.dataset.layout === urlEditorLayout));
}

function syncUrlAddons() {
  field("urlScheduleRange").hidden = value("urlScheduleMode") !== "range";
  field("urlScheduleWeekly").hidden = value("urlScheduleMode") !== "weekly";
  field("urlScheduleZone").textContent = value("urlScheduleMode") === "always" ? "" : "Saat qurşağı: " + urlEditorZone;
  field("urlGatePasswordGroup").hidden = value("urlGateMode") !== "password";
  field("urlGatePassword").disabled = value("urlGateMode") !== "password" || !["url", "image"].includes(moduleTypeSelect.value);
}

function localDateInput(instant) {
  const date = new Date(instant);
  return instant && Number.isFinite(date.getTime()) ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
}

function loadUrlSettings(extra, editing) {
  const type = moduleTypeSelect.value;
  const raw = type === "image" ? extra?.imageBlock : extra?.urlBlock;
  const config = type === "image" ? normalizeImageBlock(raw || { layout: field("moduleGridCheck").checked ? "grid" : "single" }) : normalizeUrlBlock(raw);
  urlEditorLayout = config.layout;
  urlEditorGlobalStyles = normalizeUrlStyles(currentDesign[editorStyleKey(type)]);
  field("imageInspectorColumns").value = String(config.columns || 2);
  field("imageDisableClick").checked = config.disableClick === true;
  field("imageEditorStatus").textContent = "";
  field("imagePromptGroup").hidden = true;
  field("imagePromptText").value = "";
  urlEditorLocalStyles = { ...config.style };
  urlStylesChanged = false;
  hasUrlGatePassword = raw?.hasPassword === true;
  urlEditorZone = config.schedule.mode === "weekly" ? config.schedule.zone : Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Baku";
  field("urlPrivateTag").value = config.tag;
  field("urlAlignment").value = config.align;
  field("urlAnimation").value = config.animation;
  field("urlClickGoal").value = config.goal || "";
  field("urlScheduleMode").value = config.schedule.mode;
  field("urlScheduleFrom").value = localDateInput(config.schedule.from);
  field("urlScheduleTo").value = localDateInput(config.schedule.to);
  field("urlWeeklyStart").value = config.schedule.start;
  field("urlWeeklyEnd").value = config.schedule.end;
  scheduleDays.forEach((input, index) => { input.checked = config.schedule.days.includes(index); });
  field("urlGateMode").value = config.gate;
  field("urlGatePassword").value = "";
  field("urlGatePassword").placeholder = hasUrlGatePassword ? "Mövcud parolu saxlamaq üçün boş buraxın" : "Ən azı 6 simvol";
  field("urlSchedulePanel").open = config.schedule.mode !== "always";
  field("urlGoalPanel").open = Boolean(config.goal);
  field("urlGatePanel").open = config.gate !== "none";
  field("saveUrlBlockBtn").textContent = editing ? "Saxla" : "Yarat";
  styleControls.forEach(display => display());
  syncUrlAddons();
}

function readUrlSettings() {
  const date = id => { const raw = value(id); return raw && Number.isFinite(Date.parse(raw)) ? new Date(raw).toISOString() : ""; };
  const type = moduleTypeSelect.value;
  const normalize = type === "image" ? normalizeImageBlock : normalizeUrlBlock;
  return normalize({
    columns: Number(value("imageInspectorColumns")), disableClick: field("imageDisableClick").checked,
    layout: urlEditorLayout, align: value("urlAlignment"), animation: value("urlAnimation"), tag: value("urlPrivateTag"),
    style: urlEditorLocalStyles, goal: Number(value("urlClickGoal")), gate: value("urlGateMode"),
    schedule: { mode: value("urlScheduleMode"), from: date("urlScheduleFrom"), to: date("urlScheduleTo"),
      start: value("urlWeeklyStart"), end: value("urlWeeklyEnd"), days: scheduleDays.flatMap((input, day) => input.checked ? [day] : []), zone: urlEditorZone }
  });
}

field("urlScheduleMode").onchange = syncUrlAddons;
field("urlGateMode").onchange = syncUrlAddons;
field("imageDisableClick").onchange = () => { syncUrlLayout(); updateLivePreview(); };

function addImageToEditor(url) {
  if (urlEditorLayout === "single") field("moduleImage").value = url;
  else {
    const rows = field("moduleCollectionRows");
    if (rows.children.length === 1 && !Object.values(collectionValues()[0]).some(Boolean)) rows.replaceChildren();
    addCollectionRow({ image: url });
  }
  updateLivePreview();
}

async function uploadEditorImage(file) {
  const response = await fetch("/api/user/images", { method: "POST", body: file });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Şəkil yüklənmədi.");
  return data.url;
}

async function runImageTask(work) {
  if (imageBusy) return;
  const session = blockEditorSession;
  const accepts = () => session === blockEditorSession && moduleTypeSelect.value === "image" && modal.style.display === "flex";
  const status = field("imageEditorStatus");
  imageBusy = true;
  for (const id of ["imageModeUpload", "imagePromptSubmit", "imageGenerate"]) field(id).disabled = true;
  status.textContent = "Şəkil hazırlanır…";
  try {
    const result = await work();
    if (accepts()) {
      result.urls.forEach(addImageToEditor);
      status.textContent = [result.urls.length ? result.urls.length + " şəkil əlavə edildi." : "", ...result.errors].filter(Boolean).join(" ");
    }
  } catch (err) { if (accepts()) status.textContent = err.message; }
  finally {
    imageBusy = false;
    for (const id of ["imageModeUpload", "imagePromptSubmit", "imageGenerate"]) field(id).disabled = false;
  }
}

field("imageModeUpload").onchange = event => {
  const files = [...event.target.files];
  event.target.value = "";
  if (!files.length) return;
  return runImageTask(async () => {
    const urls = [], errors = [];
    for (const file of files) {
      try { urls.push(await uploadEditorImage(file)); }
      catch (err) { errors.push(file.name + " · " + err.message); }
    }
    return { urls, errors };
  });
};

field("imageChooseGallery").onclick = () => {
  const current = [value("moduleImage"), ...collectionValues().map(item => item.image)].map(imageSource).filter(Boolean);
  const urls = [...new Set([...mediaGalleryUrls(), ...current])];
  openLibrary("Şəkil seçin", urls.map(url => {
    const button = menuButton("", () => { field("studioLibrary").close(); addImageToEditor(url); });
    button.className = "library-media";
    const image = new Image();
    image.src = url;
    image.alt = "Bu şəkli seç";
    button.append(image);
    return button;
  }), "Qalereyada şəkil yoxdur. Öz faylınızı yükləyə bilərsiniz.");
};

field("imageGenerate").onclick = () => {
  field("imagePromptGroup").hidden = !field("imagePromptGroup").hidden;
  if (!field("imagePromptGroup").hidden) field("imagePromptText").focus();
};
field("imagePromptSubmit").onclick = () => {
  const prompt = value("imagePromptText");
  if (!prompt) { field("imageEditorStatus").textContent = "Şəklin təsvirini yazın."; return; }
  return runImageTask(async () => {
    const result = await requestJson("/api/user/images/generate", "POST", { prompt });
    return { urls: [result.url], errors: [] };
  });
};

field("urlSuggestTitle").onclick = () => {
  try {
    const url = new URL(value("moduleUrl"));
    if (!["https:", "http:"].includes(url.protocol)) throw new Error();
    field("moduleTitle").value = url.hostname.replace(/^www\./, "");
    updateLivePreview();
  } catch { showToast("Etibarlı URL daxil edin."); }
};

function syncUrlWorkspace(type) {
  const image = type === "image";
  const enabled = type === "url" || image;
  modal.classList.toggle("is-url-mode", enabled);
  modal.classList.toggle("is-image-mode", image);
  for (const id of ["urlLayoutGroup", "urlExtraSettings", "urlStylesInspector", "saveUrlBlockBtn"]) field(id).hidden = !enabled;
  for (const id of ["urlClickGoal", "urlScheduleFrom", "urlScheduleTo", "urlWeeklyStart", "urlWeeklyEnd"]) field(id).disabled = !enabled;
  field("urlSuggestTitle").hidden = type !== "url";
  field("imageEditorOptions").hidden = !image;
  field("imageLayoutOptions").hidden = !image;
  field("urlLayoutOptions").hidden = image;
  field("urlAlignmentLabel").hidden = image;
  field("imageColumnsInspector").hidden = !image;
  field("blockStyleScopeHelp").textContent = image ? "Ümumi üslub bütün şəkil düymələrinə, fərdi üslub yalnız bu düyməyə tətbiq olunur." : "Ümumi üslub bütün URL düymələrinə, fərdi üslub yalnız bu düyməyə tətbiq olunur.";
  syncUrlAddons();
  syncUrlLayout();
}

function updateModalFieldsForType(type) {
  field("customFormBuilder").hidden = type !== "form";
  field("followLinksGroup").hidden = type !== "follow";
  for (const id of ["followInstagram", "followTiktok", "followTwitter"]) field(id).disabled = type !== "follow";
  updateCollectionVisibility(type);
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
    urlInput.type = type === "email" ? "email" : type === "instagram" ? "text" : "url";
    urlInput.placeholder = type === "instagram" ? "@hesab və ya https://instagram.com/hesab" : "https://example.com";
  }

  if (lblTitle) lblTitle.textContent = 'Başlıq';
  if (lblUrl) lblUrl.textContent = 'Keçid (URL)';
  if (lblDesc) lblDesc.textContent = 'Açıqlama / Təsvir';
  if (lblImage) lblImage.textContent = 'Şəkil URL-i';

  if (type === 'link' || type === 'url') {
    if (lblTitle) lblTitle.textContent = 'Düymə Başlığı';
    if (lblUrl) lblUrl.textContent = 'Keçid (URL)';
    if (fGroupIcon) fGroupIcon.style.display = 'block';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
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
  } else if (type === 'gallery') {
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
  } else if (type === 'audio') {
    if (lblTitle) lblTitle.textContent = 'Audio / Mahnı Başlığı';
    if (lblUrl) lblUrl.textContent = 'Spotify, Apple Music, SoundCloud və ya audio URL-i';
    if (lblDesc) lblDesc.textContent = 'Mahnı və ya ifaçı haqqında qeyd';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (urlInput) urlInput.required = true;
  } else if (type === 'video' || type === 'embed') {
    if (lblTitle) lblTitle.textContent = 'Video Başlığı';
    if (lblUrl) lblUrl.textContent = 'YouTube, Vimeo, TikTok və ya video URL-i';
    if (urlInput) urlInput.required = true;
  } else if (type === 'resume') {
    if (lblTitle) lblTitle.textContent = 'Vəzifə (Məs: Senior UI/UX Dizayner)';
    if (lblDesc) lblDesc.textContent = 'Təcrübə, layihələr və görülən işlər';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
    if (fGroupExtraCompany) fGroupExtraCompany.style.display = 'block';
    if (fGroupExtraPeriod) fGroupExtraPeriod.style.display = 'block';
  } else if (type === 'instagram') {
    if (lblTitle) lblTitle.textContent = 'Blok başlığı (istəyə bağlı)';
    if (lblUrl) lblUrl.textContent = 'Instagram hesabı və ya profil linki';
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
    if (lblDesc) lblDesc.textContent = 'Zaman xəttinin təsviri (istəyə bağlı)';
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
    if (lblUrl) lblUrl.textContent = 'Calendly, Cal.com və ya rezervasiya keçidi';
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
    if (lblDesc) lblDesc.textContent = 'Qovluğun təsviri (istəyə bağlı)';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
  } else if (type === 'tabs') {
    if (lblTitle) lblTitle.textContent = 'Əsas Tab Başlığı (Məs: Məhsullar)';
    if (lblDesc) lblDesc.textContent = 'Digər tablar (vergüllə: Kurslar, Kitablar, Blog)';
    if (fGroupUrl) fGroupUrl.style.display = 'none';
    if (fGroupDesc) fGroupDesc.style.display = 'block';
  }
  syncUrlWorkspace(type);
}

if (moduleTypeSelect) {
  moduleTypeSelect.addEventListener('change', () => {
    if (moduleTypeSelect.value === 'tabs' && !value('editModuleId')) {
      closeModal();
      openAddTabPrompt();
      return;
    }
    blockEditorSession++;
    setBlockCollection(moduleTypeSelect.value);
    if (["url", "image"].includes(moduleTypeSelect.value)) loadUrlSettings(undefined, Boolean(value("editModuleId")));
    if (moduleTypeSelect.value === "form" && !field("customFormFields").children.length) setFormBuilder(defaultContactFields);
    updateModalFieldsForType(moduleTypeSelect.value);
  });
}

window.openCreateModal = (type = 'url', isGrid = false) => {
  const modalHeading = document.getElementById('modalHeading');
  if (modalHeading) modalHeading.textContent = 'Yeni Blok Əlavə Et';
  blockEditorSession++;
  moduleForm.reset();
  setFormBuilder(type === "form" ? defaultContactFields : []);
  setBlockCollection(type);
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

  loadUrlSettings(undefined, false);
  if (type === "url" && modalHeading) modalHeading.textContent = "Yeni URL düyməsi";
  if (type === "image" && modalHeading) modalHeading.textContent = "Yeni şəkil düyməsi";
  updateModalFieldsForType(type);
  if (modal) modal.style.display = 'flex';
  (fGroupTitle.style.display === 'none' ? moduleTypeSelect : field('moduleTitle')).focus();
  updateLivePreview();
};

window.editModule = (id) => {
  const mod = currentLinks.find(l => l.id === id);
  if (!mod) return;
  blockEditorSession++;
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
  setBlockCollection(type, mod, extra);
  if (type === "timeline" && (!Array.isArray(extra.steps) || !extra.steps.length || extra.steps.join("\n").trim() === value("moduleDesc"))) field("moduleDesc").value = "";
  field("moduleDetails").value = ({
    donate: extra.paypal || ""
  })[type] || "";
  field("moduleRating").value = String(extra.rating || 5);
  field("followInstagram").value = extra.instagram || "";
  field("followTiktok").value = extra.tiktok || "";
  field("followTwitter").value = extra.twitter || "";
  const formFields = normalizeFields(extra.fields);
  setFormBuilder(type === "form" ? (formFields.length ? formFields : defaultContactFields) : []);
  if (document.getElementById('moduleExtraCompany')) document.getElementById('moduleExtraCompany').value = extra.company || '';
  if (document.getElementById('moduleExtraPeriod')) document.getElementById('moduleExtraPeriod').value = extra.period || '';
  if (document.getElementById('moduleExtraAuthor')) document.getElementById('moduleExtraAuthor').value = extra.author || '';
  if (document.getElementById('moduleExtraRole')) document.getElementById('moduleExtraRole').value = extra.role || '';
  if (document.getElementById('moduleExtraBtnText')) document.getElementById('moduleExtraBtnText').value = extra.btn_text || '';
  if (document.getElementById('moduleExtraColor')) document.getElementById('moduleExtraColor').value = extra.bg_color || '#fef08a';

  loadUrlSettings(extra, true);
  if (type === 'url' && modalHeading) modalHeading.textContent = 'URL düyməsini redaktə et';
  if (type === 'image' && modalHeading) modalHeading.textContent = 'Şəkil düyməsini redaktə et';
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
  if (payload.type !== 'divider' && !payload.title && !payload.description && !payload.url && !payload.image_url && !value('moduleDetails') && !['gallery', 'image', 'timeline', 'faq', 'folder', 'follow'].includes(payload.type)) {
    return showToast('Blokun məzmununu daxil edin.');
  }
  if (['url', 'link', 'video', 'audio', 'instagram', 'booking', 'file', 'embed'].includes(payload.type) && !safeUrl(payload.url, '')) {
    return showToast('Etibarlı keçid daxil edin.');
  }
  const rows = collectionValues().filter(item => Object.values(item).some(Boolean));
  if (payload.type === "gallery" && (!details.images.length || details.images.length !== rows.length)) return showToast("Qalereya üçün hər sətrə etibarlı şəkil əlavə edin.");
  if (payload.type === "timeline" && (!details.steps.length || details.steps.length !== rows.length)) return showToast("Hər mərhələyə başlıq yazın.");
  if (payload.type === "faq" && details.items.length !== rows.length) return showToast("Hər sətrə sual və cavab yazın.");
  if (payload.type === "folder" && ((!details.links.length && !safeUrl(payload.url, "")) || details.links.length !== rows.length)) return showToast("Qovluğa etibarlı keçid əlavə edin.");
  if (payload.type === "instagram" && details.instagramMode === "manual" && (!details.posts.length || details.posts.length !== rows.length)) return showToast("1–3 etibarlı Instagram post keçidi əlavə edin.");
  if (field("galleryUpload").disabled) return showToast("Şəkillər hələ yüklənir.");
  if (payload.type === "form" && (!details.fields.length || normalizeFields(details.fields).length !== details.fields.length)) return showToast("Formada ən azı bir adlı sahə saxlayın.");
  if (payload.type === "quote" && !payload.title) return showToast("Sitat mətnini daxil edin.");
  if (payload.type === "heading" && !payload.title && !payload.description) return showToast("Bölmə başlığını daxil edin.");
  if (payload.type === "discount" && !details.code) return showToast("Endirim kodunu daxil edin.");
  if (payload.type === "faq" && !details.items.length) return showToast("Ən azı bir sual və cavab daxil edin.");
  if (payload.type === "follow" && ![payload.url, details.instagram, details.tiktok, details.twitter].some(url => safeUrl(url, ""))) return showToast("Sosial şəbəkə keçidi daxil edin.");
  if (payload.type === "donate" && ![payload.url, details.paypal].some(url => safeUrl(url, ""))) return showToast("İanə keçidini daxil edin.");
  if (payload.type === "countdown" && !value('moduleExtraDate')) return showToast('Tarix və saatı seçin.');
  if (['card', 'banner'].includes(payload.type) && !safeUrl(payload.image_url, '')) return showToast('Şəklin URL-ni daxil edin.');
  if (["url", "image"].includes(payload.type)) {
    const config = payload.type === "url" ? details.urlBlock : details.imageBlock;
    if (payload.type === "url") {
      let url;
      try { url = new URL(payload.url); } catch {}
      if (!url || !["https:", "http:"].includes(url.protocol)) return showToast("HTTP və ya HTTPS keçidi daxil edin.");
    } else {
      if (imageBusy) return showToast("Şəkil hazırlanır.");
      if (config.layout === "single" && !imageSource(payload.image_url)) return showToast("Şəkil seçin və ya URL daxil edin.");
      if (config.layout !== "single" && (!details.images.length || details.images.length !== rows.length)) return showToast("Hər sətrə etibarlı şəkil əlavə edin.");
    }
    if (config.schedule.mode === "range" && (!config.schedule.from && !config.schedule.to || config.schedule.from && config.schedule.to && config.schedule.from >= config.schedule.to)) return showToast("Tarix aralığını yoxlayın.");
    if (config.schedule.mode === "weekly" && (!config.schedule.days.length || !config.schedule.start || !config.schedule.end || config.schedule.start === config.schedule.end)) return showToast("Həftənin günlərini və fərqli başlanğıc, son saatlarını seçin.");
    if (config.gate === "password" && (!hasUrlGatePassword || value("urlGatePassword")) && value("urlGatePassword").length < 6) return showToast("Ən azı 6 simvolluq parol daxil edin.");
    if (config.gate === "password" && value("urlGatePassword")) payload.gatePassword = value("urlGatePassword");
    if (urlStylesChanged) payload[editorStyleKey(payload.type)] = urlEditorGlobalStyles;
  }
  const button = field("saveModuleBtn");
  const urlButton = field("saveUrlBlockBtn");
  if (button.disabled) return;
  button.disabled = urlButton.disabled = true;
  try {
    await requestJson(id ? '/api/user/links/' + id : '/api/user/links', id ? 'PUT' : 'POST', payload);
    const styleKey = editorStyleKey(payload.type);
    if (payload[styleKey]) currentDesign[styleKey] = payload[styleKey];
    await reloadLinks();
    closeModal();
    showToast('Blok qaralamada saxlanıldı.');
  } catch (err) { showToast(err.message); }
  finally { button.disabled = urlButton.disabled = false; }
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
  blockClickTotals = data.clickTotals || {};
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
const sidebarButtons = [...document.querySelectorAll("#studioSidebarNav button[data-pane]")];
const sidebar = field("studioSidebar");
const sidebarToggle = field("toggleSidebar");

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
  field(target).focus({ preventScroll: true });
  field(target).scrollIntoView({ block: "nearest" });
}

async function openSubmissions() {
  const title = "Forma müraciətləri";
  const status = document.createElement("p");
  status.textContent = "Yüklənir…";
  openLibrary(title, [status], "");
  try {
    const { submissions } = await requestJson("/api/user/submissions");
    const rows = submissions.map(item => {
      const row = document.createElement("p");
      row.className = "submission-row";
      const values = Array.isArray(item.answers) && item.answers.length ? item.answers.map(answer => answer.label + ": " + answer.value) : [item.name, item.email, item.message].filter(Boolean);
      row.textContent = values.join(" · ") || "Boş cavab";
      return row;
    });
    if (field("studioLibrary").open && field("libraryTitle").textContent === title) {
      openLibrary(title, rows, "Hələ müraciət yoxdur.");
    }
  } catch (err) { status.textContent = err.message; }
}

const commandDialog = field("studioSearch");
const commandInput = field("commandSearchInput");
const commandResults = field("commandResults");
let commandButtons = [];
let commandIndex = -1;

const commandPaths = {
  add: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8m-4-4v8"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 5H6a2 2 0 0 0-2 2v9"/>',
  view: '<path d="M12 5H5v14h14v-7M14 4h6v6m0-6-9 9"/>',
  analytics: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  item: '<path d="M4 6h16M4 12h16M4 18h16"/>'
};

function commandIcon(name) {
  const existing = sidebarButtons.find(button => button.dataset.pane === name)?.querySelector("svg");
  if (existing) return existing.cloneNode(true);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [key, value] of Object.entries({ viewBox: "0 0 24 24", width: 17, height: 17, fill: "none", stroke: "currentColor", "stroke-width": 1.65, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(key, value);
  svg.innerHTML = commandPaths[name] || commandPaths.item;
  return svg;
}

function selectCommand(index, scroll = false) {
  commandIndex = index;
  commandButtons.forEach((button, position) => button.setAttribute("aria-selected", String(position === index)));
  const active = commandButtons[index];
  if (!active) return commandInput.removeAttribute("aria-activedescendant");
  commandInput.setAttribute("aria-activedescendant", active.id);
  if (scroll) active.scrollIntoView({ block: "nearest" });
}

function showPageFromSearch() {
  if (currentUser) field("sidebarUserAvatarLink").click();
  else location.href = "/login";
}

function commandGroups() {
  const quick = [
    { label: "Blok əlavə et", icon: "add", keywords: "add block yeni", run: () => window.openAddBlockPicker() },
    { label: "Linki kopyala", icon: "copy", keywords: "copy link url domain", run: () => currentUser ? copyHandleLink() : showPageFromSearch() },
    { label: "Səhifəyə bax", icon: "view", keywords: "view page preview profil", run: showPageFromSearch },
    { label: "Statistika", icon: "analytics", keywords: "analytics views", run: () => runSidebarAction("analytics") }
  ];
  const navigation = ["blocks", "analytics", "forms", "settings", "styles", "profiles", "mockups", "print", "home"].map(pane => {
    const button = sidebarButtons.find(item => item.dataset.pane === pane);
    return { label: button.title, icon: pane, keywords: pane, run: () => runSidebarAction(pane) };
  });
  const settings = [
    { label: "Bio və profil məlumatları", icon: "profiles", keywords: "bio avatar name header", run: () => { field("accHeader").open = true; activateEditor("blocks", "profBio"); } },
    { label: "Sosial şəbəkələr", icon: "settings", keywords: "social instagram tiktok", run: () => { field("accSocials").open = true; activateEditor("blocks", "socInstagram"); } },
    { label: "Paylaşım ayarları", icon: "settings", keywords: "share settings", run: () => { field("sharingOptions").open = true; activateEditor("styles", "showShare"); } }
  ];
  const sections = [{ id: "home", title: "Ana səhifə" }, ...tabs].map(tab => ({ label: tab.title, keywords: "tab section bölmə", run: () => { field("editorTab").value = tab.id; field("editorTab").onchange({ target: field("editorTab") }); activateEditor("blocks", "editorTab"); } }));
  const blocks = currentLinks.map(link => ({ label: link.title || link.url || "Başlıqsız blok", keywords: [link.type, link.url, link.description, readObject(link.extra_data).urlBlock?.tag, readObject(link.extra_data).imageBlock?.tag, "blok block tag teq"].join(" "), run: () => {
    field("editorTab").value = readObject(link.extra_data).tab || "home";
    if (!field("editorTab").value) field("editorTab").value = "home";
    field("editorTab").onchange({ target: field("editorTab") });
    activateEditor("blocks", "editorTab");
    window.editModule(link.id);
  } }));
  const types = [...document.querySelectorAll("#liinksModulesGrid button[aria-label]")].map(button => ({ label: button.getAttribute("aria-label"), icon: "add", keywords: button.textContent + " yeni add block", run: () => button.click() }));
  return [[null, quick], ["Keçidlər", navigation], ["Ayarlar", settings], ["Bölmələr", sections], ["Mövcud bloklar", blocks], ["Yeni bloklar", types]];
}

function renderCommands() {
  const terms = commandInput.value.trim().toLocaleLowerCase("az").split(/\s+/).filter(Boolean);
  field("commandSuggestions").hidden = terms.length > 0;
  commandButtons = [];
  commandResults.replaceChildren();
  for (const [title, entries] of commandGroups().slice(0, terms.length ? undefined : 2)) {
    const matches = entries.filter(entry => terms.every(term => (entry.label + " " + (entry.keywords || "")).toLocaleLowerCase("az").includes(term)));
    if (!matches.length) continue;
    const group = document.createElement("div");
    group.className = title ? "command-group" : "command-quick";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", title || "Sürətli əməliyyatlar");
    if (title) {
      const heading = document.createElement("p");
      heading.className = "command-group-title";
      heading.textContent = title;
      group.append(heading);
    }
    for (const entry of matches) {
      const button = document.createElement("button");
      const index = commandButtons.length;
      button.type = "button";
      button.id = "command-option-" + index;
      button.className = "command-option";
      button.tabIndex = -1;
      button.dataset.icon = entry.icon || "item";
      button.setAttribute("role", "option");
      const icon = document.createElement("span");
      icon.className = "command-icon";
      icon.append(commandIcon(entry.icon));
      button.append(icon, entry.label);
      button.onpointerenter = () => selectCommand(index);
      button.onclick = () => { commandDialog.close(); entry.run(); };
      commandButtons.push(button);
      group.append(button);
    }
    commandResults.append(group);
  }
  if (!commandButtons.length) {
    const empty = document.createElement("p");
    empty.className = "command-empty";
    empty.textContent = "Uyğun nəticə tapılmadı.";
    commandResults.append(empty);
  }
  selectCommand(commandButtons.length ? 0 : -1);
}

commandInput.oninput = renderCommands;
commandInput.onkeydown = event => {
  if (!commandButtons.length) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const next = commandIndex + (event.key === "ArrowDown" ? 1 : -1);
    selectCommand((next + commandButtons.length) % commandButtons.length, true);
  } else if (event.key === "Enter") {
    event.preventDefault();
    commandButtons[commandIndex]?.click();
  }
};
field("commandSuggestions").onclick = event => {
  if (!event.target.dataset.query) return;
  commandInput.value = event.target.dataset.query;
  renderCommands();
  commandInput.focus();
};
commandDialog.onclick = event => {
  if (event.target !== commandDialog) return;
  const bounds = commandDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) commandDialog.close();
};

function openMenuSearch() {
  if (commandDialog.open) { commandInput.focus(); return; }
  if (field("studioLibrary").open) field("studioLibrary").close();
  commandInput.value = "";
  renderCommands();
  commandDialog.showModal();
  commandInput.focus();
}

const formTemplates = [
  ["mail", "Əlaqə forması", "Ziyarətçilər sizə mesaj göndərə bilsin.", "Göndər", defaultContactFields],
  ["inbox", "Xəbər bülleteni", "Bir e-poçt sahəsi ilə abunəçi toplayın.", "Abunə ol", null],
  ["people", "Gözləmə siyahısı", "Gələcək buraxılış üçün ad və e-poçt toplayın.", "Siyahıya qoşul", [["Ad və soyad", "text"], ["E-poçt", "email"]]],
  ["calendar", "Tədbirdə iştirak", "Qonaqların iştirakını təsdiqləyin.", "Cavabı göndər", [["Ad və soyad", "text"], ["E-poçt", "email"], ["İştirak edəcəksiniz?", "attendance"]]],
  ["star", "Rəy forması", "Ziyarətçilərdən qiymət və şərh alın.", "Rəy bildir", [["Qiymət", "rating"], ["Şərh", "textarea", false]]],
  ["question", "Sual-cavab", "İzləyicilərin suallarını qəbul edin.", "Sualı göndər", [["Sualınız", "textarea"]]],
  ["clock", "Rezervasiya sorğusu", "Görüş üçün uyğun tarix və əlaqə məlumatı alın.", "Sorğu göndər", [["Ad və soyad", "text"], ["E-poçt", "email"], ["Uyğun tarix", "date"], ["Əlavə qeyd", "textarea", false]]],
  ["target", "Müştəri müraciəti", "Potensial müştərilərdən ilkin məlumat alın.", "Müraciət et", [["Ad və soyad", "text"], ["E-poçt", "email"], ["Şirkət", "text", false], ["Telefon", "tel", false], ["Nəyə ehtiyacınız var?", "textarea"]]],
  ["truck", "Çatdırılma məlumatı", "Göndəriş üçün ünvan və telefon nömrəsi alın.", "Məlumatı göndər", [["Alıcının adı", "text"], ["Çatdırılma ünvanı", "textarea"], ["Telefon", "tel"], ["Poçt indeksi", "text", false]]],
  ["add", "Boş forma", "Bir sahə ilə başlayıb formanı özünüz qurun.", "Göndər", [["", "text"]]]
];

const templatePaths = {
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  inbox: '<path d="m3 14 3-8h12l3 8v5H3zm0 0h6l1 2h4l1-2h6"/>',
  people: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3m2-15a3 3 0 0 1 0 6m1 3a4 4 0 0 1 3 4v2"/>',
  calendar: '<rect x="4" y="6" width="16" height="15" rx="2"/><path d="M8 3v6m8-6v6M4 11h16"/>',
  star: '<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  truck: '<path d="M2 6h12v11H2zm12 4h4l4 4v3h-8z"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>'
};

function showFormTemplates() {
  const dialog = field("formsTemplates");
  const cards = formTemplates.map(([icon, title, description, submit, fields]) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "forms-template-card";
    if (icon === "add") card.classList.add("forms-template-blank");
    const symbol = document.createElement("span");
    symbol.className = "forms-template-icon";
    const svg = commandIcon("add");
    if (templatePaths[icon]) svg.innerHTML = templatePaths[icon];
    symbol.append(svg);
    const text = document.createElement("span");
    const label = document.createElement("strong");
    label.textContent = title;
    const caption = document.createElement("span");
    caption.textContent = description;
    text.append(label, caption);
    card.append(symbol, text);
    card.onclick = () => {
      dialog.close();
      activateEditor("blocks", "editorTab");
      window.openCreateModal(fields ? "form" : "collect_emails");
      field("moduleTitle").value = icon === "add" ? "" : title;
      field("moduleExtraBtnText").value = submit;
      if (fields) setFormBuilder(fields.map(config => Array.isArray(config) ? { label: config[0], type: config[1], required: config[2] !== false } : config));
      updateLivePreview();
    };
    return card;
  });
  field("formTemplateList").replaceChildren(...cards);
  if (!dialog.open) dialog.showModal();
}

field("formsInboxBtn").onclick = () => { field("formsTemplates").close(); openSubmissions(); };

const analyticsDialog = field("studioAnalytics");
const analyticsContent = field("analyticsContent");
const analyticsDays = field("analyticsDays");
const analyticsNumber = new Intl.NumberFormat("az");
let analyticsRequest = 0;

function analyticsNode(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderAnalytics(data) {
  const metricCards = analyticsNode("div", "analytics-metrics");
  const rate = data.visitors ? 100 * data.convertedVisitors / data.visitors : 0;
  const metrics = [
    ["Baxışlar", data.views], ["Unikal ziyarətçilər", data.visitors], ["Kliklər", data.clicks],
    ["Klik edən ziyarətçilər", data.clickingVisitors], ["Klik faizi", analyticsNumber.format(Math.round(rate * 10) / 10) + "%"], ["Forma müraciətləri", data.submissions]
  ];
  for (const [label, amount] of metrics) {
    const card = analyticsNode("div", "analytics-metric");
    card.append(analyticsNode("span", "", label), analyticsNode("strong", "", typeof amount === "number" ? analyticsNumber.format(amount) : amount));
    metricCards.append(card);
  }

  const chartPanel = analyticsNode("section", "analytics-panel");
  chartPanel.append(analyticsNode("h3", "", "Günlük baxışlar və kliklər"));
  const legend = analyticsNode("p", "analytics-legend");
  legend.append(analyticsNode("span", "legend-views", "Baxış"), analyticsNode("span", "legend-clicks", "Klik"));
  chartPanel.append(legend);
  const byDate = new Map(data.daily.map(day => [day.day, day]));
  const peak = Math.max(1, ...data.daily.flatMap(day => [day.total, day.clicks]));
  const chart = analyticsNode("div", "analytics-chart");
  chart.setAttribute("role", "list");
  chart.setAttribute("aria-label", "Günlər üzrə baxış və klik sayı");
  const axis = analyticsNode("div", "analytics-axis");
  const start = Date.parse(data.since);
  for (let index = 0; index < data.days; index++) {
    const date = new Date(start + index * 86400000);
    const key = date.toISOString().slice(0, 10);
    const item = byDate.get(key) || { total: 0, clicks: 0, visitors: 0 };
    const summary = key + " · " + item.total + " baxış · " + item.clicks + " klik · " + item.visitors + " ziyarətçi";
    const bucket = analyticsNode("div", "analytics-bucket");
    bucket.setAttribute("role", "listitem");
    bucket.setAttribute("aria-label", summary);
    bucket.title = summary;
    for (const [name, value] of [["views", item.total], ["clicks", item.clicks]]) {
      const bar = analyticsNode("span", "analytics-bar " + name);
      bar.style.height = 100 * value / peak + "%";
      bucket.append(bar);
    }
    chart.append(bucket);
    if (index === 0 || index === data.days - 1) axis.append(analyticsNode("span", "", key));
  }
  chartPanel.append(chart, axis);

  const buttonsPanel = analyticsNode("section", "analytics-panel");
  buttonsPanel.append(analyticsNode("h3", "", "Düymələr üzrə nəticələr"));
  if (!data.buttons.length) {
    buttonsPanel.append(analyticsNode("p", "analytics-empty", "Bu tarix aralığında düymə kliki qeydə alınmayıb."));
  } else {
    const table = analyticsNode("table", "analytics-table");
    const header = analyticsNode("thead");
    const headerRow = analyticsNode("tr");
    for (const label of ["Düymə", "Kliklər", "Unikal ziyarətçilər"]) {
      const cell = analyticsNode("th", "", label); cell.scope = "col"; headerRow.append(cell);
    }
    header.append(headerRow); table.append(header);
    const rows = analyticsNode("tbody");
    const maxClicks = Math.max(1, data.buttons[0].clicks);
    for (const item of data.buttons) {
      const row = analyticsNode("tr");
      const linkCell = analyticsNode("td");
      linkCell.append(analyticsNode("strong", "", item.label || item.title || "Düymə " + item.linkId));
      if (item.title && item.label && item.title !== item.label) linkCell.append(analyticsNode("small", "", item.title));
      const clicksCell = analyticsNode("td", "", analyticsNumber.format(item.clicks));
      const bar = analyticsNode("span", "analytics-table-bar");
      bar.style.width = 100 * item.clicks / maxClicks + "%";
      bar.setAttribute("aria-hidden", "true");
      clicksCell.append(bar);
      row.append(linkCell, clicksCell, analyticsNode("td", "", analyticsNumber.format(item.visitors)));
      rows.append(row);
    }
    table.append(rows); buttonsPanel.append(table);
  }
  const note = analyticsNode("p", "analytics-note", "Unikal ziyarətçilər anonim brauzer identifikatoruna əsasən hesablanır. Profil sahibinin baxış və klikləri sayılmır.");
  analyticsContent.replaceChildren(metricCards, chartPanel, buttonsPanel, note);
}

async function refreshAnalytics() {
  const request = ++analyticsRequest;
  analyticsContent.replaceChildren(analyticsNode("p", "analytics-empty", "Statistika yüklənir…"));
  try {
    const data = await requestJson("/api/user/analytics?days=" + analyticsDays.value);
    if (request === analyticsRequest && analyticsDialog.open) renderAnalytics(data);
  } catch (err) {
    if (request === analyticsRequest) analyticsContent.replaceChildren(analyticsNode("p", "analytics-empty", err.message), menuButton("Yenidən yoxla", refreshAnalytics));
  }
}

function openAnalytics() {
  if (!analyticsDialog.open) analyticsDialog.showModal();
  return refreshAnalytics();
}

analyticsDays.onchange = refreshAnalytics;

const sidebarActions = {
  search: openMenuSearch,
  home: () => openLibrary("İdarəetmə paneli", [
    menuButton("Səhifəni redaktə et", () => { field("studioLibrary").close(); sidebarActions.blocks(); }),
    menuButton("Profilə bax", () => { field("studioLibrary").close(); if (currentUser) field("sidebarUserAvatarLink").click(); else location.href = "/login"; })
  ], ""),
  blocks: () => activateEditor("blocks", "quickPasteInput"),
  styles: () => activateEditor("styles", "searchStylesInput"),
  profiles: () => { field("accHeader").open = true; activateEditor("blocks", "profName"); },
  settings: () => openLibrary("Ayarlar", [
    menuButton("Profil məlumatları", () => { field("studioLibrary").close(); sidebarActions.profiles(); }),
    menuButton("Sosial şəbəkələr", () => { field("studioLibrary").close(); field("accSocials").open = true; activateEditor("blocks", "socInstagram"); }),
    menuButton("Görünüş və paylaşım", () => { field("studioLibrary").close(); field("sharingOptions").open = true; activateEditor("styles", "showShare"); })
  ], ""),
  forms: showFormTemplates,
  mockups: () => openLibrary("Cihaz önizləməsi", [
    ...[["Mobil", "mobile"], ["Masaüstü", "desktop"]].map(([label, mode]) => menuButton(label, () => {
      window.switchDeviceView(mode);
      field("studioLibrary").close();
    }))
  ], ""),
  print: () => {
    const preview = field("previewIframe").contentWindow;
    if (!field("previewIframe").srcdoc || !preview) return showToast("Önizləmə hələ hazır deyil.");
    preview.focus();
    preview.print();
  },
  analytics: openAnalytics
};

function setSidebarExpanded(expanded) {
  sidebar.classList.toggle("is-expanded", expanded);
  sidebarToggle.setAttribute("aria-expanded", String(expanded));
  sidebarToggle.setAttribute("aria-label", expanded ? "Menyu adlarını gizlət" : "Menyu adlarını göstər");
}

sidebarToggle.onclick = () => setSidebarExpanded(!sidebar.classList.contains("is-expanded"));
document.addEventListener("pointerdown", event => {
  if (!sidebar.contains(event.target)) setSidebarExpanded(false);
});

async function runSidebarAction(pane) {
  try {
    if (!currentUser && pane === "analytics") {
      const status = document.createElement("p");
      status.textContent = "Məlumat üçün hesabınıza daxil olun və ya redaktoru yenidən yükləyin.";
      return openLibrary("Hesab məlumatları", [status, menuButton("Yenidən yüklə", () => location.reload())], "");
    }
    await sidebarActions[pane]();
  } catch (err) { showToast(err.message || "Menyu əməliyyatı tamamlanmadı."); }
}

for (const button of sidebarButtons) button.onclick = () => {
  setSidebarExpanded(false);
  return runSidebarAction(button.dataset.pane);
};

document.addEventListener("keydown", event => {
  if (event.key === "Escape") setSidebarExpanded(false);
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    if (field("moduleModal").style.display === "flex" || field("addBlockModal").style.display === "flex") return;
    event.preventDefault();
    runSidebarAction("search");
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
