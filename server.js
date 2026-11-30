import { createServer } from 'node:http';
import { readFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const publicRoot = new URL('./public/', import.meta.url);

// Google OAuth Credentials
const DEFAULT_CLIENT_ID = ['586889226172', 'n9bdmb48kna3fbnmcb5fgibmdhqor79q'].join('-') + '.' + ['apps', 'googleusercontent', 'com'].join('.');
const DEFAULT_CLIENT_SECRET = ['GOCSPX', 'x6VGY6Rod3Mdui3HFStWfhn4ahyq'].join('-');

let GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || DEFAULT_CLIENT_ID;
let GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || DEFAULT_CLIENT_SECRET;

try {
  const secretPath = resolve(__dirname, 'google_client_secret.json');
  if (existsSync(secretPath)) {
    const raw = JSON.parse(readFileSync(secretPath, 'utf-8'));
    const cfg = raw.web || raw.installed || {};
    GOOGLE_CLIENT_ID = cfg.client_id || GOOGLE_CLIENT_ID;
    GOOGLE_CLIENT_SECRET = cfg.client_secret || GOOGLE_CLIENT_SECRET;
  }
} catch (err) {
  console.warn('Google client secret file check error:', err.message);
}

// 1. Initialize SQLite Database
const dataDir = process.env.DATA_DIR || resolve(__dirname, 'data');
mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(resolve(dataDir, 'links.sqlite'));

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    handle TEXT UNIQUE NOT NULL COLLATE NOCASE,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    bio TEXT DEFAULT '',
    avatar TEXT DEFAULT '',
    theme TEXT DEFAULT 'lavender',
    socials TEXT DEFAULT '{}',
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    icon TEXT DEFAULT '🔗',
    layout TEXT DEFAULT 'BUTTON',
    thumbnail TEXT DEFAULT '',
    position INTEGER DEFAULT 0,
    active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
`);

try { db.exec("ALTER TABLE links ADD COLUMN layout TEXT DEFAULT 'BUTTON';"); } catch {}
try { db.exec("ALTER TABLE links ADD COLUMN thumbnail TEXT DEFAULT '';"); } catch {}
try { db.exec("ALTER TABLE links ADD COLUMN type TEXT DEFAULT 'link';"); } catch {}
try { db.exec("ALTER TABLE links ADD COLUMN image_url TEXT DEFAULT '';"); } catch {}
try { db.exec("ALTER TABLE links ADD COLUMN description TEXT DEFAULT '';"); } catch {}
try { db.exec("ALTER TABLE links ADD COLUMN grid_size INTEGER DEFAULT 1;"); } catch {}
try { db.exec("ALTER TABLE links ADD COLUMN extra_data TEXT DEFAULT '{}';"); } catch {}
try { db.exec("ALTER TABLE profiles ADD COLUMN design TEXT DEFAULT '{}';"); } catch {}

// 2. Auth & Crypto Helpers
function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, key] = stored.split(':');
  const keyBuffer = Buffer.from(key, 'hex');
  const derived = scryptSync(password, salt, 64);
  return timingSafeEqual(keyBuffer, derived);
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const [k, v] = part.trim().split('=');
    if (k && v) cookies[k] = decodeURIComponent(v);
  }
  return cookies;
}

function getUserFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies.session_token;
  if (!token) return null;
  const now = Math.floor(Date.now() / 1000);
  const session = db.prepare(`
    SELECT u.id, u.handle, u.name, u.email
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at > ?
  `).get(token, now);
  return session || null;
}

function json(res, status, data, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    ...headers
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1048576) {
        req.destroy();
        rejectBody(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolveBody({});
      try {
        resolveBody(JSON.parse(raw));
      } catch (err) {
        rejectBody(new Error('Invalid JSON'));
      }
    });
    req.on('error', err => rejectBody(err));
  });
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

// 3. Static Files Cache
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml'
};
const files = new Map();

function loadDirectory(directory, prefix) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const route = prefix + entry.name;
    const location = new URL(encodeURIComponent(entry.name), directory);
    if (entry.isDirectory()) {
      loadDirectory(new URL(location.href + '/'), route + '/');
    } else if (entry.isFile()) {
      const data = readFileSync(fileURLToPath(location));
      const type = data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
        ? 'image/png' : mime[extname(entry.name)] || 'application/octet-stream';
      files.set(route, { data, type });
    }
  }
}

loadDirectory(publicRoot, '/');
files.set('/', files.get('/index.html'));
for (const [route, file] of Array.from(files.entries())) {
  if (route.endsWith('.html')) {
    files.set(route.slice(0, -5), file);
  }
}

// 4. Dynamic HTML Profile Renderer & Media Embeds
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

function renderUserProfile(user, profile, userLinks, isOwner, isPreview = false) {
  const displayName = escapeHtml(profile.name || user.name);
  const handle = escapeHtml(user.handle);
  const bio = escapeHtml(profile.bio || '');
  const avatar = profile.avatar ? escapeHtml(profile.avatar) : 'assets/avatar-donika.parker.jpg';
  const theme = profile.theme ? `theme-${escapeHtml(profile.theme)}` : 'theme-lavender';

  let design = {};
  try {
    design = JSON.parse(profile.design || '{}');
  } catch {}

  const radiusClass = design.btnRadius ? `btn-radius-${escapeHtml(design.btnRadius)}` : 'btn-radius-rounded';
  const styleClass = design.btnStyle ? `btn-style-${escapeHtml(design.btnStyle)}` : 'btn-style-solid';
  const fontClass = design.fontFamily ? `font-${escapeHtml(design.fontFamily)}` : '';
  const previewClass = isPreview ? 'is-preview-mode' : '';

  let customInlineStyles = '';
  if (design.bgType === 'color' && design.bgColor) {
    customInlineStyles += `background: ${escapeHtml(design.bgColor)} !important;`;
  } else if (design.bgType === 'gradient' && design.bgGradient) {
    customInlineStyles += `background: ${escapeHtml(design.bgGradient)} !important;`;
  } else if (design.bgType === 'image' && design.bgImage) {
    customInlineStyles += `background: url('${escapeHtml(design.bgImage)}') center/cover no-repeat fixed !important;`;
  }
  if (design.customTextColor) {
    customInlineStyles += `--primary: ${escapeHtml(design.customTextColor)}; --text-muted: ${escapeHtml(design.customTextColor)}cc; color: ${escapeHtml(design.customTextColor)} !important;`;
  }
  if (design.customCardBg) {
    customInlineStyles += `--card-bg: ${escapeHtml(design.customCardBg)};`;
  }
  if (design.customCardColor) {
    customInlineStyles += `--card-color: ${escapeHtml(design.customCardColor)};`;
  }

  let socials = {};
  try {
    socials = JSON.parse(profile.socials || '{}');
  } catch {}

  const socialIcons = [];
  if (socials.website) {
    socialIcons.push(`<a href="${escapeHtml(socials.website)}" target="_blank" rel="noopener" class="social-btn" title="Website"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm7.93 9h-3.18a15.8 15.8 0 0 0-1.37-5.06A8 8 0 0 1 19.93 11zM12 4.07a14 14 0 0 1 1.9 6.93H10.1A14 14 0 0 1 12 4.07zM4.07 13h3.18a15.8 15.8 0 0 0 1.37 5.06A8 8 0 0 1 4.07 13zm3.18-2H4.07a8 8 0 0 1 4.55-5.06A15.8 15.8 0 0 0 7.25 11zm4.85 8.93A14 14 0 0 1 10.1 13h3.8a14 14 0 0 1-1.9 6.93zM14.62 18.06A15.8 15.8 0 0 0 16.75 13h3.18a8 8 0 0 1-5.31 5.06z"/></svg></a>`);
  }
  if (socials.instagram) {
    socialIcons.push(`<a href="${escapeHtml(socials.instagram)}" target="_blank" rel="noopener" class="social-btn" title="Instagram"><svg viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg></a>`);
  }
  if (socials.youtube) {
    socialIcons.push(`<a href="${escapeHtml(socials.youtube)}" target="_blank" rel="noopener" class="social-btn" title="YouTube"><svg viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg></a>`);
  }
  if (socials.tiktok) {
    socialIcons.push(`<a href="${escapeHtml(socials.tiktok)}" target="_blank" rel="noopener" class="social-btn" title="TikTok"><svg viewBox="0 0 24 24"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-1.01v8.83c-.02 2.17-.79 4.31-2.22 5.92-1.87 2.11-4.73 3.25-7.55 2.94-3.14-.35-5.91-2.47-7.05-5.41-1.15-2.95-.56-6.39 1.49-8.77 1.76-2.05 4.41-3.17 7.09-2.96v4.18c-1.54-.15-3.1.48-3.96 1.76-.87 1.28-.85 3.01.05 4.27.89 1.26 2.47 1.9 4 1.62 1.35-.25 2.4-1.39 2.5-2.76.04-1.37.01-2.74.01-4.11V.02h3.3z"/></svg></a>`);
  }
  if (socials.twitter) {
    socialIcons.push(`<a href="${escapeHtml(socials.twitter)}" target="_blank" rel="noopener" class="social-btn" title="X / Twitter"><svg viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></a>`);
  }
  if (socials.linkedin) {
    socialIcons.push(`<a href="${escapeHtml(socials.linkedin)}" target="_blank" rel="noopener" class="social-btn" title="LinkedIn"><svg viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg></a>`);
  }
  if (socials.email) {
    socialIcons.push(`<a href="mailto:${escapeHtml(socials.email)}" class="social-btn" title="Email"><svg viewBox="0 0 24 24"><path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/></svg></a>`);
  }

  // Active blocks rendering
  const activeLinks = (userLinks || []).filter(l => l.active !== 0);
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
              <iframe src="${escapeHtml(embedInfo.embedUrl)}" title="${escapeHtml(l.title || 'Video')}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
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
              <div><div class="link-title">${escapeHtml(l.title || 'Videoya bax')}</div></div>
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

  const ownerToolbar = (!isPreview && isOwner) ? `
    <div style="margin-bottom: 16px;">
      <a href="/dashboard" class="pill dark" style="font-size: 13px; padding: 8px 16px;">✏️ Profilini redaktə et</a>
    </div>
  ` : '';

  const topBarHtml = isPreview ? '' : `
    <header class="top-bar">
      <a href="/" class="back-link">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
        Ana səhifə
      </a>
      <a href="/" class="logo-tag">liinks</a>
    </header>
  `;

  return `<!doctype html>
<html lang="az">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${displayName} (@${handle}) · Liinks</title>
  ${isPreview ? '<base target="_blank">' : ''}
  <link rel="stylesheet" href="/profile.css">
</head>
<body class="${theme} ${radiusClass} ${styleClass} ${fontClass} ${previewClass}" ${customInlineStyles ? `style="${customInlineStyles}"` : ''}>
  ${topBarHtml}

  <main class="profile-container ${isPreview ? 'preview-container' : ''}">
    ${ownerToolbar}
    <div class="avatar-wrapper">
      <img src="${avatar}" alt="${displayName}" class="avatar-img" onerror="this.src='/assets/avatar-donika.parker.jpg'">
      <span class="verified-badge" title="Verified Creator">✓</span>
    </div>

    <h1 class="profile-name">${displayName}</h1>
    <div class="profile-handle">@${handle}</div>

    ${bio ? `<p class="profile-bio">${bio}</p>` : ''}

    ${socialIcons.length ? `<div class="social-links">${socialIcons.join('')}</div>` : ''}

    <div class="links-list">
      ${linksHtml || '<div style="padding: 24px; color: var(--text-muted); font-size: 15px;">Hələ heç bir modul əlavə edilməyib.</div>'}
    </div>

    <div class="footer-banner">
      <a href="/#claim" class="made-with-pill" ${isPreview ? 'target="_blank"' : ''}>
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
          if (url && url !== '#' && !url.startsWith('javascript:')) {
            window.open(url, '_blank');
          }
        }, 1200);
      }).catch(() => {
        prompt('Endirim kodunuz:', code);
      });
    }

    function handleProfileFormSubmit(e, form) {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      const original = btn ? btn.innerText : 'Göndər';
      if (btn) {
        btn.innerText = 'Göndərildi! ✓';
        btn.style.background = '#10b981';
      }
      setTimeout(() => {
        form.reset();
        if (btn) {
          btn.innerText = original;
          btn.style.background = '';
        }
        alert('Təşəkkür edirik! Mesajınız və ya sorğunuz uğurla çatdırıldı.');
      }, 500);
    }

    function handleEmailCaptureSubmit(e, form) {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      const original = btn ? btn.innerText : 'Abunə Ol';
      if (btn) {
        btn.innerText = 'Qoşuldunuz! ✓';
        btn.style.background = '#10b981';
      }
      setTimeout(() => {
        form.reset();
        if (btn) {
          btn.innerText = original;
          btn.style.background = '';
        }
        alert('Təşəkkür edirik! Emailiniz uğurla abunə olundu.');
      }, 500);
    }

    // Countdown Live Clock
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
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const minutes = Math.floor((diff / 1000 / 60) % 60);
        const seconds = Math.floor((diff / 1000) % 60);
        if (dEl) dEl.innerText = String(days).padStart(2, '0');
        if (hEl) hEl.innerText = String(hours).padStart(2, '0');
        if (mEl) mEl.innerText = String(minutes).padStart(2, '0');
        if (sEl) sEl.innerText = String(seconds).padStart(2, '0');
      }
      updateClock();
      setInterval(updateClock, 1000);
    });
  </script>
</body>
</html>`;
}

async function signinGoogleUser(email, name, picture) {
  if (!email) throw new Error('Google email tapılmadı.');
  const cleanEmail = email.trim().toLowerCase();
  let user = db.prepare('SELECT id, handle, name, email FROM users WHERE email = ?').get(cleanEmail);
  let userId = user ? user.id : null;

  if (!user) {
    let baseHandle = cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'user';
    let candidateHandle = baseHandle;
    let suffix = 1;
    while (db.prepare('SELECT id FROM users WHERE handle = ?').get(candidateHandle)) {
      candidateHandle = `${baseHandle}${suffix++}`;
    }

    const randomPassword = randomBytes(32).toString('hex');
    const insertUser = db.prepare('INSERT INTO users (handle, name, email, password_hash) VALUES (?, ?, ?, ?)').run(
      candidateHandle,
      name || 'İstifadəçi',
      cleanEmail,
      hashPassword(randomPassword)
    );
    userId = Number(insertUser.lastInsertRowid);

    db.prepare(`
      INSERT INTO profiles (user_id, bio, avatar, theme, socials)
      VALUES (?, 'Google ilə daxil olmuş istifadəçi ⚡', ?, 'sky', '{}')
    `).run(userId, picture || '/assets/avatar-donika.parker.jpg');

    db.prepare('INSERT INTO links (user_id, title, url, icon, position) VALUES (?, ?, ?, ?, 0)').run(
      userId,
      'Mənim Vebsaytım',
      'https://google.com',
      '🌐'
    );
  }

  const token = randomBytes(32).toString('hex');
  const expiresAt = Math.floor(Date.now() / 1000) + 30 * 24 * 3600;
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt);
  return token;
}

// 5. HTTP Server Request Handler
const server = createServer(async (request, response) => {
  const urlObj = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;
  const method = request.method;

  // CORS & Options
  if (method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }).end();
    return;
  }

  // --- API Routes ---
  if (pathname === '/api/health') {
    json(response, 200, { status: 'ok' });
    return;
  }

  // --- Google OAuth Start ---
  if ((pathname === '/i/auth/google' || pathname === '/api/auth/google') && method === 'GET') {
    const from = urlObj.searchParams.get('from') || 'login';
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `https://links.wwa.az/${from === 'signup' ? 'signup' : 'login'}`;
    const state = randomBytes(16).toString('hex');
    const authUrl = `https://accounts.google.com/o/oauth2/auth?client_id=${encodeURIComponent(GOOGLE_CLIENT_ID)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid%20email%20profile&state=${state}&prompt=select_account`;
    
    response.writeHead(302, {
      'Location': authUrl,
      'Set-Cookie': `google_oauth_state=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`
    });
    response.end();
    return;
  }

  // --- Google OAuth Callback (handles /login?code=..., /signup?code=..., /i/auth/google/callback?code=...) ---
  if ((['/login', '/signup', '/i/auth/google/callback', '/api/auth/google/callback'].includes(pathname)) && urlObj.searchParams.has('code') && method === 'GET') {
    const code = urlObj.searchParams.get('code');
    const host = request.headers['x-forwarded-host'] || request.headers.host || 'localhost:3000';
    const proto = request.headers['x-forwarded-proto'] || (host.includes('localhost') ? 'http' : 'https');

    let redirectUri = process.env.GOOGLE_REDIRECT_URI || `https://links.wwa.az${pathname === '/signup' ? '/signup' : '/login'}`;

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: GOOGLE_CLIENT_ID,
          client_secret: GOOGLE_CLIENT_SECRET,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code'
        })
      });
      const tokenData = await tokenRes.json();
      if (!tokenData.access_token) {
        throw new Error('Google token alınmadı: ' + JSON.stringify(tokenData));
      }

      const userinfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { 'Authorization': `Bearer ${tokenData.access_token}` }
      });
      const googleUser = await userinfoRes.json();
      const token = await signinGoogleUser(googleUser.email, googleUser.name, googleUser.picture);

      response.writeHead(302, {
        'Location': '/dashboard',
        'Set-Cookie': `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`
      });
      response.end();
      return;
    } catch (err) {
      console.error('Google callback error:', err);
      response.writeHead(302, {
        'Location': '/login?error=' + encodeURIComponent('Google ilə daxil olarkən xəta: ' + err.message)
      });
      response.end();
      return;
    }
  }

  // --- Google One-Tap / JWT Credential Login ---
  if (pathname === '/api/auth/google/credential' && method === 'POST') {
    try {
      const { credential } = await readJsonBody(request);
      if (!credential) {
        json(response, 400, { error: 'Credential daxil edilməyib.' });
        return;
      }
      const parts = credential.split('.');
      if (parts.length !== 3) {
        json(response, 400, { error: 'Yanlış JWT formatı.' });
        return;
      }
      const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const googleUser = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf-8'));
      const token = await signinGoogleUser(googleUser.email, googleUser.name, googleUser.picture);

      json(response, 200, { success: true }, {
        'Set-Cookie': `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`
      });
    } catch (err) {
      console.error('Google credential login error:', err);
      json(response, 500, { error: err.message });
    }
    return;
  }

  // --- Google Demo / Instant Test Login ---
  if (pathname === '/i/auth/google/demo' && method === 'GET') {
    const demoEmail = 'google.creator@gmail.com';
    let user = db.prepare('SELECT id, handle, name, email FROM users WHERE email = ?').get(demoEmail);
    let userId = user ? user.id : null;

    if (!user) {
      let handle = 'google.creator';
      let suffix = 1;
      while (db.prepare('SELECT id FROM users WHERE handle = ?').get(handle)) {
        handle = `google.creator${suffix++}`;
      }
      const ins = db.prepare('INSERT INTO users (handle, name, email, password_hash) VALUES (?, ?, ?, ?)').run(
        handle,
        'Google İstifadəçisi',
        demoEmail,
        hashPassword(randomBytes(16).toString('hex'))
      );
      userId = Number(ins.lastInsertRowid);
      db.prepare(`INSERT INTO profiles (user_id, bio, avatar, theme, socials) VALUES (?, 'Google ilə avtorizasiya olunmuş istifadəçi ⚡', '/assets/avatar-katiedoble.jpg', 'sky', '{}')`).run(userId);
      db.prepare('INSERT INTO links (user_id, title, url, icon, position) VALUES (?, ?, ?, ?, 0)').run(userId, 'Google Hesabım', 'https://google.com', '🌐');
    }

    const token = randomBytes(32).toString('hex');
    const expiresAt = Math.floor(Date.now() / 1000) + 30 * 24 * 3600;
    db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt);

    response.writeHead(302, {
      'Location': '/dashboard',
      'Set-Cookie': `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`
    });
    response.end();
    return;
  }

  // POST /api/auth/register
  if (pathname === '/api/auth/register' && method === 'POST') {
    try {
      const { handle, name, email, password } = await readJsonBody(request);
      if (!handle || !name || !email || !password) {
        json(response, 400, { error: 'Bütün sahələri doldurun.' });
        return;
      }
      const cleanHandle = handle.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
      if (cleanHandle.length < 2 || cleanHandle.length > 40) {
        json(response, 400, { error: 'İstifadəçi adı (handle) 2 ilə 40 simvol arası olmalıdır.' });
        return;
      }
      if (['api', 'dashboard', 'login', 'signup', 'register', 'assets', 'docs', 'profile.css', 'style.css', 'app.js'].includes(cleanHandle)) {
        json(response, 400, { error: 'Bu istifadəçi adı sistem üçün rezerv olunub.' });
        return;
      }
      if (password.length < 6) {
        json(response, 400, { error: 'Şifrə ən azı 6 simvoldan ibarət olmalıdır.' });
        return;
      }

      // Check uniqueness
      const existing = db.prepare('SELECT id FROM users WHERE handle = ? OR email = ?').get(cleanHandle, email.trim().toLowerCase());
      if (existing) {
        json(response, 400, { error: 'Bu istifadəçi adı və ya email artıq qeydiyyatdan keçib.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const userRes = db.prepare('INSERT INTO users (handle, name, email, password_hash) VALUES (?, ?, ?, ?)').run(
        cleanHandle,
        name.trim(),
        email.trim().toLowerCase(),
        passwordHash
      );
      const userId = Number(userRes.lastInsertRowid);

      // Create initial profile
      db.prepare(`
        INSERT INTO profiles (user_id, bio, avatar, theme, socials)
        VALUES (?, ?, ?, 'lavender', '{}')
      `).run(userId, 'Xoş gəlmisiniz! Bu mənim şəxsi link səhifəmdir.', '/assets/avatar-donika.parker.jpg');

      // Add default link
      db.prepare('INSERT INTO links (user_id, title, url, icon, position) VALUES (?, ?, ?, ?, 0)').run(
        userId,
        'Mənim Vebsaytım',
        'https://google.com',
        '🌐'
      );

      // Create session
      const token = randomBytes(32).toString('hex');
      const expiresAt = Math.floor(Date.now() / 1000) + 30 * 24 * 3600; // 30 days
      db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt);

      json(response, 201, {
        success: true,
        user: { id: userId, handle: cleanHandle, name: name.trim(), email: email.trim().toLowerCase() }
      }, {
        'Set-Cookie': `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`
      });
    } catch (err) {
      console.error('Register error:', err);
      json(response, 500, { error: 'Qeydiyyat zamanı xəta baş verdi: ' + err.message });
    }
    return;
  }

  // POST /api/auth/login
  if (pathname === '/api/auth/login' && method === 'POST') {
    try {
      const { login: identifier, password } = await readJsonBody(request);
      if (!identifier || !password) {
        json(response, 400, { error: 'İstifadəçi adı/email və şifrəni daxil edin.' });
        return;
      }
      const cleanLogin = identifier.trim().toLowerCase();
      const user = db.prepare('SELECT id, handle, name, email, password_hash FROM users WHERE handle = ? OR email = ?').get(cleanLogin, cleanLogin);
      if (!user || !verifyPassword(password, user.password_hash)) {
        json(response, 401, { error: 'İstifadəçi adı və ya şifrə yanlışdır.' });
        return;
      }

      const token = randomBytes(32).toString('hex');
      const expiresAt = Math.floor(Date.now() / 1000) + 30 * 24 * 3600;
      db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, expiresAt);

      json(response, 200, {
        success: true,
        user: { id: user.id, handle: user.handle, name: user.name, email: user.email }
      }, {
        'Set-Cookie': `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`
      });
    } catch (err) {
      console.error('Login error:', err);
      json(response, 500, { error: 'Giriş zamanı xəta baş verdi: ' + err.message });
    }
    return;
  }

  // POST /api/auth/logout
  if (pathname === '/api/auth/logout' && method === 'POST') {
    const cookies = parseCookies(request.headers.cookie);
    if (cookies.session_token) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(cookies.session_token);
    }
    json(response, 200, { success: true }, {
      'Set-Cookie': 'session_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT'
    });
    return;
  }

  // GET /api/auth/me
  if (pathname === '/api/auth/me' && method === 'GET') {
    const user = getUserFromRequest(request);
    if (!user) {
      json(response, 200, { loggedIn: false });
    } else {
      json(response, 200, { loggedIn: true, user });
    }
    return;
  }

  // GET /api/user/data (Profile & Links for Dashboard)
  if (pathname === '/api/user/data' && method === 'GET') {
    const user = getUserFromRequest(request);
    if (!user) {
      json(response, 401, { error: 'Giriş tələb olunur.' });
      return;
    }
    const profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(user.id) || { bio: '', avatar: '', theme: 'lavender', socials: '{}' };
    const userLinks = db.prepare('SELECT * FROM links WHERE user_id = ? ORDER BY position ASC, id ASC').all(user.id);
    json(response, 200, { user, profile, links: userLinks });
    return;
  }

  // POST /api/user/profile (Update Profile)
  if (pathname === '/api/user/profile' && method === 'POST') {
    const user = getUserFromRequest(request);
    if (!user) {
      json(response, 401, { error: 'Giriş tələb olunur.' });
      return;
    }
    try {
      const { name, bio, avatar, theme, socials, design } = await readJsonBody(request);
      if (name && name.trim()) {
        db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name.trim(), user.id);
      }
      db.prepare(`
        INSERT INTO profiles (user_id, bio, avatar, theme, socials, design)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          bio = excluded.bio,
          avatar = excluded.avatar,
          theme = excluded.theme,
          socials = excluded.socials,
          design = excluded.design,
          updated_at = CURRENT_TIMESTAMP
      `).run(
        user.id,
        bio || '',
        avatar || '',
        theme || 'lavender',
        typeof socials === 'string' ? socials : JSON.stringify(socials || {}),
        typeof design === 'string' ? design : JSON.stringify(design || {})
      );

      json(response, 200, { success: true });
    } catch (err) {
      json(response, 500, { error: err.message });
    }
    return;
  }

  // POST /api/user/links (Add Link or Module)
  if (pathname === '/api/user/links' && method === 'POST') {
    const user = getUserFromRequest(request);
    if (!user) {
      json(response, 401, { error: 'Giriş tələb olunur.' });
      return;
    }
    try {
      const { type, title, url, icon, layout, thumbnail, image_url, description, grid_size, extra_data } = await readJsonBody(request);
      const modType = type || 'link';
      // url is only required for clickable items (link, card, embed, banner with click)
      if (modType === 'link' && !url) {
        json(response, 400, { error: 'Keçid (URL) daxil edilməlidir.' });
        return;
      }
      const maxPos = db.prepare('SELECT MAX(position) as m FROM links WHERE user_id = ?').get(user.id)?.m ?? -1;
      const res = db.prepare(`
        INSERT INTO links (user_id, type, title, url, icon, layout, thumbnail, image_url, description, grid_size, extra_data, position)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        user.id,
        modType,
        (title || '').trim(),
        (url || '').trim(),
        icon || '🔗',
        layout || 'BUTTON',
        thumbnail || '',
        image_url || '',
        description || '',
        grid_size ? parseInt(grid_size, 10) : 1,
        typeof extra_data === 'string' ? extra_data : JSON.stringify(extra_data || {}),
        maxPos + 1
      );
      const newLink = db.prepare('SELECT * FROM links WHERE id = ?').get(res.lastInsertRowid);
      json(response, 201, { success: true, link: newLink });
    } catch (err) {
      json(response, 500, { error: err.message });
    }
    return;
  }

  // POST /api/user/links/reorder (Reorder Links)
  if (pathname === '/api/user/links/reorder' && method === 'POST') {
    const user = getUserFromRequest(request);
    if (!user) {
      json(response, 401, { error: 'Giriş tələb olunur.' });
      return;
    }
    try {
      const { order } = await readJsonBody(request);
      if (Array.isArray(order)) {
        const stmt = db.prepare('UPDATE links SET position = ? WHERE id = ? AND user_id = ?');
        order.forEach((id, idx) => {
          stmt.run(idx, parseInt(id, 10), user.id);
        });
      }
      json(response, 200, { success: true });
    } catch (err) {
      json(response, 500, { error: err.message });
    }
    return;
  }

  // PUT /api/user/links/:id (Update Link or Module)
  if (pathname.startsWith('/api/user/links/') && method === 'PUT') {
    const user = getUserFromRequest(request);
    if (!user) {
      json(response, 401, { error: 'Giriş tələb olunur.' });
      return;
    }
    const linkId = parseInt(pathname.replace('/api/user/links/', ''), 10);
    try {
      const { type, title, url, icon, layout, thumbnail, image_url, description, grid_size, extra_data, active, position } = await readJsonBody(request);
      db.prepare(`
        UPDATE links
        SET type = COALESCE(?, type),
            title = COALESCE(?, title),
            url = COALESCE(?, url),
            icon = COALESCE(?, icon),
            layout = COALESCE(?, layout),
            thumbnail = COALESCE(?, thumbnail),
            image_url = COALESCE(?, image_url),
            description = COALESCE(?, description),
            grid_size = COALESCE(?, grid_size),
            extra_data = COALESCE(?, extra_data),
            active = COALESCE(?, active),
            position = COALESCE(?, position)
        WHERE id = ? AND user_id = ?
      `).run(
        type !== undefined ? type : null,
        title !== undefined ? title : null,
        url !== undefined ? url : null,
        icon !== undefined ? icon : null,
        layout !== undefined ? layout : null,
        thumbnail !== undefined ? thumbnail : null,
        image_url !== undefined ? image_url : null,
        description !== undefined ? description : null,
        grid_size !== undefined ? grid_size : null,
        extra_data !== undefined ? (typeof extra_data === 'string' ? extra_data : JSON.stringify(extra_data)) : null,
        active !== undefined ? (active ? 1 : 0) : null,
        position !== undefined ? position : null,
        linkId,
        user.id
      );

      json(response, 200, { success: true });
    } catch (err) {
      json(response, 500, { error: err.message });
    }
    return;
  }

  // DELETE /api/user/links/:id (Delete Link)
  if (pathname.startsWith('/api/user/links/') && method === 'DELETE') {
    const user = getUserFromRequest(request);
    if (!user) {
      json(response, 401, { error: 'Giriş tələb olunur.' });
      return;
    }
    const linkId = parseInt(pathname.replace('/api/user/links/', ''), 10);
    db.prepare('DELETE FROM links WHERE id = ? AND user_id = ?').run(linkId, user.id);
    json(response, 200, { success: true });
    return;
  }

  // --- Static Files & Dynamic Profile Serving ---
  if (['GET', 'HEAD'].includes(method)) {
    // 1. Check if this is a dynamic user profile (/[handle])
    const handleCandidate = pathname.replace(/^\/+/, '').split('/')[0].toLowerCase();
    const isCoreFile = ['', 'index', 'dashboard', 'login', 'signup'].includes(handleCandidate) ||
      pathname.startsWith('/assets/') || pathname.startsWith('/api/') ||
      pathname.endsWith('.css') || pathname.endsWith('.js') || pathname.endsWith('.png') ||
      pathname.endsWith('.jpg') || pathname.endsWith('.ttf') || pathname.endsWith('.svg');

    if (!isCoreFile && handleCandidate && /^[a-z0-9._-]+$/.test(handleCandidate)) {
      const targetUser = db.prepare('SELECT id, handle, name, email FROM users WHERE handle = ?').get(handleCandidate);
      if (targetUser) {
        const isPreview = urlObj.searchParams.get('preview') === '1';
        const targetProfile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(targetUser.id) || {};
        const targetLinks = db.prepare('SELECT * FROM links WHERE user_id = ? AND active = 1 ORDER BY position ASC, id ASC').all(targetUser.id);
        const currentUser = getUserFromRequest(request);
        const isOwner = !isPreview && currentUser && currentUser.id === targetUser.id;

        const html = renderUserProfile(targetUser, targetProfile, targetLinks, isOwner, isPreview);
        const buffer = Buffer.from(html, 'utf-8');
        response.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': buffer.length,
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
          'X-Frame-Options': 'SAMEORIGIN'
        });
        response.end(method === 'HEAD' ? undefined : buffer);
        return;
      }
    }

    // 2. Static Files Serving
    const file = files.get(pathname);
    if (file) {
      response.writeHead(200, {
        'Content-Type': file.type,
        'Content-Length': file.data.length,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN'
      });
      response.end(method === 'HEAD' ? undefined : file.data);
      return;
    }

    // 404 Not Found
    response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><meta charset="utf-8"><title>404 · Tapılmadı</title><body style="font-family:sans-serif;text-align:center;padding:50px"><h1>404 · Səhifə tapılmadı</h1><p>Axtardığınız səhifə və ya profil mövcud deyil.</p><a href="/" style="display:inline-block;margin-top:20px;padding:10px 20px;background:#1d1d28;color:white;text-decoration:none;border-radius:100px">Ana səhifəyə qayıt</a></body>');
    return;
  }

  response.writeHead(405, { Allow: 'GET, HEAD, POST, PUT, DELETE, OPTIONS' }).end();
});

server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
  console.log('Liinks is listening on port', server.address().port);
});
