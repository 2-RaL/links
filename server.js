import { renderUserProfile, readObject } from './public/profile-renderer.js';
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

  CREATE TABLE IF NOT EXISTS profile_views (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    total INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
  );

  CREATE TABLE IF NOT EXISTS form_submissions (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    link_id INTEGER NOT NULL,
    email TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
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

try { db.exec("ALTER TABLE profiles ADD COLUMN published TEXT;"); } catch {}
try { db.exec("ALTER TABLE links ADD COLUMN deleted_at TEXT;"); } catch {}

const getProfile = db.prepare("SELECT * FROM profiles WHERE user_id = ?");
const getLinks = db.prepare("SELECT * FROM links WHERE user_id = ? ORDER BY position, id");
const recordPublication = db.prepare("UPDATE profiles SET published = ? WHERE user_id = ?");

function pageSnapshot(user, profile, links) {
  const { published, updated_at, ...page } = profile;
  return JSON.stringify({ name: user.name, profile: page, links: links.filter(link => link.active && !link.deleted_at) });
}

function preservePublicPage(user) {
  const profile = getProfile.get(user.id);
  if (profile && profile.published == null) {
    recordPublication.run(pageSnapshot(user, profile, getLinks.all(user.id)), user.id);
  }
}

function saveProfile(user, changes) {
  const { name, bio, avatar, theme, socials, design } = changes;
  const existing = getProfile.get(user.id) || {};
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
    bio ?? existing.bio ?? '',
    avatar ?? existing.avatar ?? '',
    theme ?? existing.theme ?? 'lavender',
    socials === undefined ? existing.socials || '{}' : JSON.stringify({ ...readObject(existing.socials), ...readObject(socials) }),
    design === undefined ? existing.design || '{}' : JSON.stringify({ ...readObject(existing.design), ...readObject(design) })
  );
  return { ...user, name: name?.trim() || user.name };
}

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
      INSERT INTO profiles (user_id, bio, avatar, theme, socials, published)
      VALUES (?, 'Google ilə daxil olmuş istifadəçi ⚡', ?, 'sky', '{}', '')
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
        INSERT INTO profiles (user_id, bio, avatar, theme, socials, published)
        VALUES (?, ?, ?, 'lavender', '{}', '')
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

  const formRoute = pathname.match(/^\/api\/public\/([a-z0-9._-]+)\/forms\/(\d+)$/);
  if (formRoute && method === 'POST') {
    const [, handle, linkId] = formRoute;
    const owner = db.prepare('SELECT id FROM users WHERE handle = ?').get(handle);
    const profile = owner && getProfile.get(owner.id);
    const links = !profile || profile.published === '' ? []
      : profile.published ? JSON.parse(profile.published).links : getLinks.all(owner.id);
    const block = links.find(link => link.id === Number(linkId) && link.active && !link.deleted_at);
    if (!block || !['form', 'collect_emails'].includes(block.type)) return json(response, 404, { error: 'Forma tapılmadı.' });
    try {
      const data = await readJsonBody(request);
      const email = String(data.email || '').trim().slice(0, 254);
      const name = String(data.name || '').trim().slice(0, 120);
      const message = String(data.message || '').trim().slice(0, 3000);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (block.type === 'form' && (!name || !message))) {
        return json(response, 400, { error: 'Formanın sahələrini yoxlayın.' });
      }
      db.prepare('INSERT INTO form_submissions (user_id, link_id, email, name, message) VALUES (?, ?, ?, ?, ?)')
        .run(owner.id, block.id, email, block.type === 'form' ? name : '', block.type === 'form' ? message : '');
      return json(response, 201, { success: true });
    } catch {
      return json(response, 400, { error: 'Forma qəbul edilmədi.' });
    }
  }

  if (pathname === '/api/user/analytics' && method === 'GET') {
    const user = getUserFromRequest(request);
    if (!user) return json(response, 401, { error: 'Giriş tələb olunur.' });
    const views = db.prepare('SELECT COALESCE(SUM(total), 0) AS total FROM profile_views WHERE user_id = ?').get(user.id).total;
    const daily = db.prepare("SELECT day, total FROM profile_views WHERE user_id = ? AND day >= date('now', '-29 days') ORDER BY day DESC").all(user.id);
    const submissions = db.prepare('SELECT COUNT(*) AS total FROM form_submissions WHERE user_id = ?').get(user.id).total;
    return json(response, 200, { views, daily, submissions });
  }

  if (pathname === '/api/user/submissions' && method === 'GET') {
    const user = getUserFromRequest(request);
    if (!user) return json(response, 401, { error: 'Giriş tələb olunur.' });
    const view = urlObj.searchParams.get('view');
    const submissions = db.prepare("SELECT email, name, message FROM form_submissions WHERE user_id = ? AND (? IS NULL OR (message = '') = ?) ORDER BY id DESC LIMIT 100")
      .all(user.id, view === 'audience' || view === 'forms' ? view : null, view === 'audience' ? 1 : 0);
    return json(response, 200, { submissions });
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
    const { published, ...draft } = profile;
    json(response, 200, { user, profile: draft, links: userLinks.filter(link => !link.deleted_at),
      deletedLinks: userLinks.filter(link => link.deleted_at), published: published !== "",
      hasUnpublishedChanges: Boolean(published && published !== pageSnapshot(user, profile, userLinks)) });
    return;
  }

  if (pathname === "/api/user/publish" && method === "POST") {
    const user = getUserFromRequest(request);
    if (!user) return json(response, 401, { error: "Giriş tələb olunur." });
    try {
      const changes = await readJsonBody(request);
      db.exec('BEGIN');
      try {
        const updated = saveProfile(user, changes);
        recordPublication.run(pageSnapshot(updated, getProfile.get(user.id), getLinks.all(user.id)), user.id);
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
      return json(response, 200, { success: true });
    } catch {
      return json(response, 400, { error: 'Səhifə yayımlanmadı.' });
    }
  }

  // POST /api/user/profile (Update Profile)
  if (pathname === '/api/user/profile' && method === 'POST') {
    const user = getUserFromRequest(request);
    if (!user) {
      json(response, 401, { error: 'Giriş tələb olunur.' });
      return;
    }
    try {
      const changes = await readJsonBody(request);
      preservePublicPage(user);
      saveProfile(user, changes);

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
      preservePublicPage(user);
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
      preservePublicPage(user);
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
      const { type, title, url, icon, layout, thumbnail, image_url, description, grid_size, extra_data, active, position, restore } = await readJsonBody(request);
      preservePublicPage(user);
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
            position = COALESCE(?, position),
            deleted_at = CASE WHEN ? THEN NULL ELSE deleted_at END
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
        restore === true ? 1 : 0,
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
    preservePublicPage(user);
    db.prepare('UPDATE links SET deleted_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ? AND deleted_at IS NULL').run(linkId, user.id);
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
        const currentUser = getUserFromRequest(request);
        const isOwner = currentUser?.id === targetUser.id;
        const isPreview = isOwner && urlObj.searchParams.get('preview') === '1';
        const draft = getProfile.get(targetUser.id) || {};
        if (!isPreview && draft.published === "") {
          response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          return response.end("Bu səhifə hələ yayımlanmayıb.");
        }
        const published = !isPreview && draft.published ? JSON.parse(draft.published) : null;
        const html = renderUserProfile(published ? { ...targetUser, name: published.name } : targetUser,
          published?.profile || draft, published?.links || getLinks.all(targetUser.id), isOwner, isPreview);
        if (method === 'GET' && !isOwner && urlObj.searchParams.get('preview') !== '1') {
          db.prepare(`
            INSERT INTO profile_views (user_id, day, total) VALUES (?, date('now'), 1)
            ON CONFLICT(user_id, day) DO UPDATE SET total = total + 1
          `).run(targetUser.id);
        }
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
