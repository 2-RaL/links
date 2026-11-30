import { normalizeUrlBlock, normalizeUrlStyles, isUrlBlockVisible, normalizeImageBlock } from "./public/url-block-settings.js";
import { getInstagramFeed } from "./instagram-feed.js";
import { instagramUsername } from "./public/instagram-profile.js";
import { writeFile } from "node:fs/promises";
import { normalizeFields, fieldLimitForType } from "./public/form-fields.js";
import { renderUserProfile, renderImageContent, readObject } from './public/profile-renderer.js';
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

let GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
let GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "";

try {
  const secretPath = resolve(__dirname, 'google_client_secret.json');
  if (existsSync(secretPath)) {
    const raw = JSON.parse(readFileSync(secretPath, 'utf-8'));
    const cfg = raw.web || raw.installed || {};
    GOOGLE_CLIENT_ID ||= cfg.client_id || "";
    GOOGLE_CLIENT_SECRET ||= cfg.client_secret || "";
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

  CREATE TABLE IF NOT EXISTS profile_visitors (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    visitor TEXT NOT NULL,
    PRIMARY KEY (user_id, day, visitor)
  );

  CREATE TABLE IF NOT EXISTS profile_clicks (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    visitor TEXT NOT NULL,
    link_id INTEGER NOT NULL,
    action INTEGER NOT NULL,
    label TEXT NOT NULL,
    total INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (user_id, day, visitor, link_id, action)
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

try { db.exec("ALTER TABLE form_submissions ADD COLUMN answers TEXT DEFAULT '{}';"); } catch {}
try { db.exec("ALTER TABLE form_submissions ADD COLUMN kind TEXT;"); } catch {}

try { db.exec("ALTER TABLE users ADD COLUMN google_sub TEXT;"); } catch {}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS user_google_subject ON users(google_sub) WHERE google_sub IS NOT NULL");

const getProfile = db.prepare("SELECT * FROM profiles WHERE user_id = ?");
const getLinks = db.prepare("SELECT * FROM links WHERE user_id = ? ORDER BY position, id");
const recordPublication = db.prepare("UPDATE profiles SET published = ? WHERE user_id = ?");

function blockSettingsKey(type) {
  if (type === "image") return "imageBlock";
  if (["url", "link"].includes(type)) return "urlBlock";
}

function blockSettings(link) {
  const key = blockSettingsKey(link?.type);
  return key ? readObject(link.extra_data)[key] : null;
}

function editorLink(link) {
  const config = blockSettings(link);
  if (!config?.passwordHash) return link;
  const { passwordHash, ...publicSettings } = config;
  const key = blockSettingsKey(link.type);
  return { ...link, extra_data: JSON.stringify({ ...readObject(link.extra_data), [key]: { ...publicSettings, hasPassword: true } }) };
}

function saveLinkExtra(type, raw, password, previous) {
  const extra = { ...readObject(raw) };
  const key = blockSettingsKey(type);
  for (const field of ["urlBlock", "imageBlock"]) if (field !== key) delete extra[field];
  if (!key) return JSON.stringify(extra);
  const previousConfig = blockSettingsKey(previous?.type) === key ? blockSettings(previous) : null;
  if (!extra[key]) {
    if (previousConfig) extra[key] = previousConfig;
    return JSON.stringify(extra);
  }
  const settings = type === "image" ? normalizeImageBlock(extra[key]) : normalizeUrlBlock(extra[key]);
  if (settings.gate === "password") {
    if (typeof password === "string" && password.length >= 6 && password.length <= 128) settings.passwordHash = hashPassword(password);
    else if (!password && previousConfig?.passwordHash) settings.passwordHash = previousConfig.passwordHash;
    else throw new Error("Giriş şərti üçün 6–128 simvolluq parol daxil edin.");
  }
  extra[key] = settings;
  return JSON.stringify(extra);
}

function linkStyleChanges(type, urlStyles, imageStyles) {
  const styles = type === "image" ? imageStyles : blockSettingsKey(type) === "urlBlock" ? urlStyles : null;
  return styles ? { [type === "image" ? "imageBlockStyles" : "urlBlockStyles"]: normalizeUrlStyles(styles) } : null;
}

function mutateLink(user, styleChanges, change) {
  db.exec("BEGIN");
  try {
    preservePublicPage(user);
    const result = change();
    if (styleChanges && result.changes) saveProfile(user, { design: styleChanges });
    db.exec("COMMIT");
    return result;
  } catch (err) { db.exec("ROLLBACK"); throw err; }
}

const gateAttempts = new Map();
function allowGateAttempt(key) {
  const now = Date.now();
  let entry = gateAttempts.get(key);
  if (!entry || entry.until < now) {
    if (gateAttempts.size >= 2048) gateAttempts.delete(gateAttempts.keys().next().value);
    entry = { until: now + 60000, count: 0 };
    gateAttempts.set(key, entry);
  }
  return ++entry.count <= 10;
}

const countLinkClicks = db.prepare("SELECT link_id, SUM(total) AS total FROM profile_clicks WHERE user_id = ? GROUP BY link_id");
function clickTotals(userId) {
  return Object.fromEntries(countLinkClicks.all(userId).map(item => [item.link_id, item.total]));
}

function publicBlock(user, id) {
  const profile = user && getProfile.get(user.id);
  if (!profile || profile.published === "") return;
  const links = profile.published ? JSON.parse(profile.published).links : getLinks.all(user.id);
  return links.find(link => link.id === Number(id) && link.active && !link.deleted_at);
}

function recordLinkClick(user, request, id, action, label) {
  const visitor = parseCookies(request.headers.cookie).links_visitor;
  if (!/^[a-f0-9]{32}$/.test(visitor || "") || getUserFromRequest(request)?.id === user.id) return;
  db.prepare(`
    INSERT INTO profile_clicks (user_id, day, visitor, link_id, action, label)
    VALUES (?, date('now'), ?, ?, ?, ?)
    ON CONFLICT(user_id, day, visitor, link_id, action) DO UPDATE SET total = total + 1, label = excluded.label
  `).run(user.id, visitor, Number(id), action, label.trim().slice(0, 120));
}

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
  if (typeof password !== "string" || !/^[a-f0-9]{32}:[a-f0-9]{128}$/i.test(stored || "")) return false;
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
    if (k && v) { try { cookies[k] = decodeURIComponent(v); } catch {} }
  }
  return cookies;
}

function authCookie(request, name, value, lifetime) {
  const secure = request.socket.encrypted || String(request.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https";
  return name + "=" + value + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + lifetime + (secure ? "; Secure" : "");
}

function googleRedirect(page) {
  return process.env.GOOGLE_REDIRECT_URI || "https://links.wwa.az/" + page;
}

function googleFailure(response, page, message, cleared) {
  return response.writeHead(302, { Location: "/" + page + "?error=" + encodeURIComponent(message), "Cache-Control": "no-store",
    ...(cleared ? { "Set-Cookie": cleared } : {}) }).end();
}

function isProfileHandle(handle) {
  return /^[a-z0-9][a-z0-9._-]{1,39}$/.test(handle) && !["api", "i", "index", "dashboard", "login", "signup", "register", "assets", "docs", "media"].includes(handle)
    && !/\.(css|js|html|png|jpg|webp|gif|jpeg|ttf|svg)$/.test(handle) && !files.has("/" + handle);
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

function signinGoogleUser({ email, name, picture, sub, email_verified: verified, hd }) {
  if (!verified || typeof sub !== "string" || typeof email !== "string" || !email.includes("@")) throw new Error("Google identity unavailable");
  const cleanEmail = email.trim().toLowerCase();
  let user = db.prepare("SELECT id FROM users WHERE google_sub = ?").get(sub);
  if (!user) {
    const previous = db.prepare("SELECT id, google_sub FROM users WHERE email = ?").get(cleanEmail);
    if (previous) {
      if (previous.google_sub || (!cleanEmail.endsWith("@gmail.com") && !hd)) throw new Error("Google identity cannot be linked");
      db.prepare("UPDATE users SET google_sub = ? WHERE id = ?").run(sub, previous.id);
      user = previous;
    }
  }
  let userId = user?.id;

  if (!user) {
    const username = cleanEmail.split('@')[0].replace(/[^a-z0-9._-]/g, '').replace(/^[^a-z0-9]+/, '').slice(0, 32);
    const baseHandle = username.length >= 2 ? username : 'user';
    let candidateHandle = baseHandle;
    let suffix = 1;
    while (!isProfileHandle(candidateHandle) || db.prepare('SELECT id FROM users WHERE handle = ?').get(candidateHandle)) {
      candidateHandle = `${baseHandle}${suffix++}`;
    }

    const randomPassword = randomBytes(32).toString('hex');
    const insertUser = db.prepare('INSERT INTO users (handle, name, email, password_hash, google_sub) VALUES (?, ?, ?, ?, ?)').run(
      candidateHandle,
      name || 'İstifadəçi',
      cleanEmail,
      hashPassword(randomPassword),
      sub
    );
    userId = Number(insertUser.lastInsertRowid);

    db.prepare(`
      INSERT INTO profiles (user_id, bio, avatar, theme, socials, published)
      VALUES (?, 'Google ilə daxil olmuş istifadəçi ⚡', ?, 'sky', '{}', '')
    `).run(userId, picture || '');
  }

  const token = randomBytes(32).toString('hex');
  const expiresAt = Math.floor(Date.now() / 1000) + 30 * 24 * 3600;
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt);
  return token;
}

// 5. HTTP Server Request Handler
const maxImageSize = 8 * 1024 * 1024;

async function storeImage(buffer) {
  if (buffer.length > maxImageSize) return "";
  const header = buffer.subarray(0, 12);
  const extension = header.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) ? "png"
    : header.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")) ? "jpg"
    : /^GIF8[79]a/.test(header.toString("ascii")) ? "gif"
    : header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP" ? "webp" : "";
  if (!extension) return "";
  const file = randomBytes(24).toString("hex") + "." + extension;
  const directory = resolve(dataDir, "images");
  mkdirSync(directory, { recursive: true });
  await writeFile(resolve(directory, file), buffer, { flag: "wx" });
  return "/media/image/" + file;
}

const imageGenerationHandles = new Set((process.env.OPENAI_IMAGE_ALLOWED_HANDLES || "").toLowerCase().split(",").map(handle => handle.trim()).filter(Boolean));
const imageGenerationPending = new Set();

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

  if (pathname === "/api/auth/options" && method === "GET") {
    return json(response, 200, { google: Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) });
  }

  const authStart = ["/i/auth/google", "/api/auth/google"].includes(pathname);
  const authCallbacks = ["/login", "/signup", "/i/auth/google/callback", "/api/auth/google/callback"];
  if (method === "GET" && authStart) {
    const from = urlObj.searchParams.get("from") === "signup" ? "signup" : "login";
    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return googleFailure(response, from, "Google ilə giriş hazırda aktiv deyil.");
    const state = randomBytes(16).toString("hex");
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.search = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: googleRedirect(from), response_type: "code", scope: "openid email profile", state, prompt: "select_account" });
    return response.writeHead(302, { Location: authUrl.href, "Cache-Control": "no-store",
      "Set-Cookie": authCookie(request, "google_oauth_state", state + "." + from, 600) }).end();
  }

  if (method === "GET" && authCallbacks.includes(pathname) && (urlObj.searchParams.has("code") || (urlObj.searchParams.has("state") && urlObj.searchParams.has("error")))) {
    const [stored, page] = (parseCookies(request.headers.cookie).google_oauth_state || "").split(".");
    const from = page === "signup" ? "signup" : "login";
    const cleared = authCookie(request, "google_oauth_state", "", 0);
    if (!stored || stored !== urlObj.searchParams.get("state") || !urlObj.searchParams.has("code") || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
      return googleFailure(response, from, "Google ilə giriş tamamlanmadı. Yenidən cəhd edin.", cleared);
    }
    try {
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST", signal: AbortSignal.timeout(12000),
        body: new URLSearchParams({ code: urlObj.searchParams.get("code"), client_id: GOOGLE_CLIENT_ID,
          client_secret: GOOGLE_CLIENT_SECRET, redirect_uri: googleRedirect(from), grant_type: "authorization_code" })
      });
      const credentials = await tokenResponse.json();
      if (!tokenResponse.ok || !credentials.access_token) throw new Error("Google token unavailable");
      const identity = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: "Bearer " + credentials.access_token }, signal: AbortSignal.timeout(12000)
      });
      if (!identity.ok) throw new Error("Google identity unavailable");
      const token = signinGoogleUser(await identity.json());
      return response.writeHead(302, { Location: "/dashboard", "Cache-Control": "no-store",
        "Set-Cookie": [cleared, authCookie(request, "session_token", token, 2592000)] }).end();
    } catch { return googleFailure(response, from, "Google ilə daxil olmaq mümkün olmadı. E-poçt və şifrə ilə girişi yoxlayın.", cleared); }
  }

  // POST /api/auth/register
  if (pathname === '/api/auth/register' && method === 'POST') {
    try {
      const { handle, name, email, password } = await readJsonBody(request);
      if (![handle, name, email, password].every(value => typeof value === 'string' && value.trim())) {
        json(response, 400, { error: 'Bütün sahələri doldurun.' });
        return;
      }
      const cleanHandle = handle.trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9._-]{1,39}$/.test(cleanHandle)) {
        json(response, 400, { error: 'İstifadəçi adı (handle) 2 ilə 40 simvol arası olmalıdır.' });
        return;
      }
      if (!isProfileHandle(cleanHandle)) {
        json(response, 400, { error: 'Bu istifadəçi adı sistem üçün rezerv olunub.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.trim().length > 254 || name.trim().length > 120) {
        return json(response, 400, { error: 'Adı və e-poçt ünvanını yoxlayın.' });
      }
      if (password.length < 6 || password.length > 128) {
        json(response, 400, { error: 'Şifrə 6–128 simvol arasında olmalıdır.' });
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

      db.prepare("INSERT INTO profiles (user_id, published) VALUES (?, ?)").run(userId, "");

      // Create session
      const token = randomBytes(32).toString('hex');
      const expiresAt = Math.floor(Date.now() / 1000) + 30 * 24 * 3600; // 30 days
      db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt);

      json(response, 201, {
        success: true,
        user: { id: userId, handle: cleanHandle, name: name.trim(), email: email.trim().toLowerCase() }
      }, {
        'Set-Cookie': authCookie(request, "session_token", token, 2592000)
      });
    } catch (err) {
      json(response, 500, { error: "Qeydiyyat tamamlanmadı. Yenidən cəhd edin." });
    }
    return;
  }

  // POST /api/auth/login
  if (pathname === '/api/auth/login' && method === 'POST') {
    try {
      const { login: identifier, password } = await readJsonBody(request);
      if (typeof identifier !== 'string' || !identifier.trim() || typeof password !== 'string' || !password || password.length > 128) {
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
        'Set-Cookie': authCookie(request, "session_token", token, 2592000)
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
      'Set-Cookie': authCookie(request, "session_token", "", 0)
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

  if (pathname === "/api/user/instagram" && method === "GET") {
    if (!getUserFromRequest(request)) return json(response, 401, { error: "Giriş tələb olunur." });
    const feed = await getInstagramFeed(urlObj.searchParams.get("profile"));
    return json(response, 200, feed);
  }

  if (pathname === "/api/user/images/generate" && method === "POST") {
    const user = getUserFromRequest(request);
    if (!user) return json(response, 401, { error: "Giriş tələb olunur." });
    const key = process.env.OPENAI_API_KEY;
    if (!key || !imageGenerationHandles.has(user.handle.toLowerCase())) return json(response, 503, { error: "Bu hesab üçün AI şəkil yaratma aktiv deyil." });
    if (imageGenerationPending.has(user.id)) return json(response, 429, { error: "Əvvəlki şəkil hələ hazırlanır." });
    imageGenerationPending.add(user.id);
    try {
      const { prompt } = await readJsonBody(request);
      if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 2000) return json(response, 400, { error: "Şəkli 2000 simvola qədər təsvir edin." });
      const generated = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST", signal: AbortSignal.timeout(100000),
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({ model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.5-sunburst", prompt: prompt.trim(), size: "1024x1024", output_format: "png" })
      });
      if (!generated.ok) return json(response, 502, { error: "AI xidməti şəkli yarada bilmədi." });
      const data = await generated.json();
      const content = data.data?.[0]?.b64_json;
      const url = typeof content === "string" && content.length <= Math.ceil(maxImageSize / 3) * 4 ? await storeImage(Buffer.from(content, "base64")) : "";
      if (!url) return json(response, 502, { error: "AI xidməti etibarlı şəkil qaytarmadı." });
      return json(response, 201, { url });
    } catch { return json(response, 502, { error: "Şəkil yaradıla bilmədi." }); }
    finally { imageGenerationPending.delete(user.id); }
  }

  if (pathname === "/api/user/images" && method === "POST") {
    if (!getUserFromRequest(request)) return json(response, 401, { error: "Giriş tələb olunur." });
    if (Number(request.headers["content-length"]) > maxImageSize) return json(response, 413, { error: "Şəkil 8 MB-dan böyükdür." });
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of request) {
        size += chunk.length;
        if (size > maxImageSize) {
          json(response, 413, { error: "Şəkil 8 MB-dan böyükdür." });
          break;
        }
        chunks.push(chunk);
      }
      if (size > maxImageSize) return;
      const buffer = Buffer.concat(chunks);
      const url = await storeImage(buffer);
      if (!url) return json(response, 415, { error: "JPEG, PNG, GIF və ya WebP şəkli seçin." });
      return json(response, 201, { url });
    } catch { return json(response, 500, { error: "Şəkil yüklənmədi." }); }
  }

  const imageRoute = pathname.match(/^\/media\/image\/([a-f0-9]{48}\.(png|jpg|gif|webp))$/);
  if (imageRoute && ["GET", "HEAD"].includes(method)) {
    let data;
    try { data = readFileSync(resolve(dataDir, "images", imageRoute[1])); }
    catch { return response.writeHead(404).end(); }
    response.writeHead(200, { "Content-Type": "image/" + (imageRoute[2] === "jpg" ? "jpeg" : imageRoute[2]),
      "X-Content-Type-Options": "nosniff", "Content-Length": data.length, "Cache-Control": "public, max-age=31536000, immutable" });
    return response.end(method === "HEAD" ? undefined : data);
  }

  const unlockRoute = pathname.match(/^\/api\/public\/([a-z0-9._-]+)\/unlock\/(\d+)$/);
  if (unlockRoute && method === "POST") {
    const [, handle, id] = unlockRoute;
    const owner = db.prepare("SELECT id FROM users WHERE handle = ?").get(handle);
    const block = publicBlock(owner, id);
    const gate = blockSettings(block);
    const imageContent = block?.type === "image" ? renderImageContent(block) : null;
    const hasDestination = block?.type === "image" ? Boolean(imageContent) : /^https?:\/\//i.test(block?.url || "");
    if (!gate || gate.gate === "none" || !isUrlBlockVisible(gate) || !hasDestination) return json(response, 404, { error: "Keçid hazırda açıq deyil." });
    if (!allowGateAttempt(handle + ":" + id + ":" + request.socket.remoteAddress)) return json(response, 429, { error: "Bir dəqiqə sonra yenidən yoxlayın." });
    try {
      const data = await readJsonBody(request);
      if (gate.gate === "password") {
        if (typeof data.password !== "string" || data.password.length > 128 || !verifyPassword(data.password, gate.passwordHash)) {
          return json(response, 403, { error: "Parol səhvdir." });
        }
      } else {
        const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(response, 400, { error: "E-poçt ünvanını yoxlayın." });
        db.prepare("INSERT INTO form_submissions (user_id, link_id, email, kind) VALUES (?, ?, ?, ?)").run(owner.id, block.id, email, "collect_emails");
      }
      recordLinkClick(owner, request, block.id, 0, block.title || "URL");
      return json(response, 200, imageContent ? { imageContent } : { url: block.url }, { "Cache-Control": "no-store" });
    } catch { return json(response, 400, { error: "Keçid açıla bilmədi." }); }
  }

  const clickRoute = pathname.match(/^\/api\/public\/([a-z0-9._-]+)\/clicks\/(\d+)$/);
  if (clickRoute && method === "POST") {
    const [, handle, id] = clickRoute;
    const owner = db.prepare("SELECT id FROM users WHERE handle = ?").get(handle);
    const block = publicBlock(owner, id);
    const config = blockSettings(block);
    if (!block || (config && (config.gate !== "none" || config.disableClick || !isUrlBlockVisible(config)))) return response.writeHead(204).end();
    try {
      const { action, label } = await readJsonBody(request);
      if (!Number.isInteger(action) || action < 0 || action > 100 || typeof label !== "string") return response.writeHead(400).end();
      recordLinkClick(owner, request, id, action, label);
      return response.writeHead(204).end();
    } catch { return response.writeHead(400).end(); }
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
      const fields = block.type === "form" ? normalizeFields(readObject(block.extra_data).fields) : [];
      const answers = [];
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const email = fields.length ? "" : String(data.email || "").trim().slice(0, 254);
      const name = fields.length || block.type !== "form" ? "" : String(data.name || "").trim().slice(0, 120);
      const message = fields.length || block.type !== "form" ? "" : String(data.message || "").trim().slice(0, 3000);
      if (!fields.length && (!emailPattern.test(email) || (block.type === "form" && (!name || !message)))) {
        return json(response, 400, { error: "Formanın sahələrini yoxlayın." });
      }
      for (const field of fields) {
        const value = typeof data[field.key] === "string" ? data[field.key].trim() : "";
        const invalid = (field.required && !value) || value.length > fieldLimitForType(field.type) || (value && (
          (field.type === "email" && !emailPattern.test(value)) ||
          (field.type === "rating" && !/^[1-5]$/.test(value)) ||
          (field.type === "attendance" && !["Bəli", "Xeyr"].includes(value)) ||
          (field.type === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value))
        ));
        if (invalid) return json(response, 400, { error: "Formanın sahələrini yoxlayın." });
        if (value) answers.push({ label: field.label, value });
      }
      db.prepare("INSERT INTO form_submissions (user_id, link_id, email, name, message, answers, kind) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(owner.id, block.id, email, name, message, JSON.stringify(answers), block.type);
      return json(response, 201, { success: true });
    } catch {
      return json(response, 400, { error: 'Forma qəbul edilmədi.' });
    }
  }

  if (pathname === '/api/user/analytics' && method === 'GET') {
    const user = getUserFromRequest(request);
    if (!user) return json(response, 401, { error: 'Giriş tələb olunur.' });
    const requested = Number(urlObj.searchParams.get("days"));
    const days = [7, 30, 90].includes(requested) ? requested : 30;
    const since = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
    const daily = db.prepare(`
      WITH activity AS (
        SELECT day FROM profile_views WHERE user_id = ? AND day >= ?
        UNION SELECT day FROM profile_clicks WHERE user_id = ? AND day >= ?
      ), clicks AS (SELECT day, SUM(total) AS total FROM profile_clicks WHERE user_id = ? AND day >= ? GROUP BY day),
      visitors AS (SELECT day, COUNT(*) AS total FROM profile_visitors WHERE user_id = ? AND day >= ? GROUP BY day)
      SELECT activity.day, COALESCE(profile_views.total, 0) AS total, COALESCE(clicks.total, 0) AS clicks, COALESCE(visitors.total, 0) AS visitors
      FROM activity LEFT JOIN profile_views ON profile_views.user_id = ? AND profile_views.day = activity.day
      LEFT JOIN clicks USING (day) LEFT JOIN visitors USING (day) ORDER BY activity.day
    `).all(user.id, since, user.id, since, user.id, since, user.id, since, user.id);
    const views = daily.reduce((sum, day) => sum + day.total, 0);
    const clicks = daily.reduce((sum, day) => sum + day.clicks, 0);
    const visitors = db.prepare("SELECT COUNT(DISTINCT visitor) AS total FROM profile_visitors WHERE user_id = ? AND day >= ?").get(user.id, since).total;
    const clickingVisitors = db.prepare("SELECT COUNT(DISTINCT visitor) AS total FROM profile_clicks WHERE user_id = ? AND day >= ?").get(user.id, since).total;
    const convertedVisitors = db.prepare("SELECT COUNT(DISTINCT c.visitor) AS total FROM profile_clicks c WHERE c.user_id = ? AND c.day >= ? AND EXISTS (SELECT 1 FROM profile_visitors v WHERE v.user_id = c.user_id AND v.visitor = c.visitor AND v.day >= ?)").get(user.id, since, since).total;
    const submissions = db.prepare("SELECT COUNT(*) AS total FROM form_submissions WHERE user_id = ? AND created_at >= ?").get(user.id, since).total;
    const buttons = db.prepare(`
      SELECT link_id AS linkId, action, MAX(profile_clicks.label) AS label, COALESCE(MAX(links.title), '') AS title,
        SUM(profile_clicks.total) AS clicks, COUNT(DISTINCT profile_clicks.visitor) AS visitors
      FROM profile_clicks LEFT JOIN links ON links.id = profile_clicks.link_id AND links.user_id = profile_clicks.user_id
      WHERE profile_clicks.user_id = ? AND day >= ?
      GROUP BY link_id, action ORDER BY clicks DESC, link_id, action
    `).all(user.id, since);
    return json(response, 200, { days, since, views, visitors, clicks, clickingVisitors, convertedVisitors, submissions, daily, buttons });
  }

  if (pathname === '/api/user/submissions' && method === 'GET') {
    const user = getUserFromRequest(request);
    if (!user) return json(response, 401, { error: 'Giriş tələb olunur.' });
    const view = urlObj.searchParams.get('view');
    const submissions = db.prepare("SELECT email, name, message, answers FROM form_submissions WHERE user_id = ? AND (? IS NULL OR COALESCE(kind, CASE WHEN message = '' THEN 'collect_emails' ELSE 'form' END) = ?) ORDER BY id DESC LIMIT 100")
      .all(user.id, view === 'audience' || view === 'forms' ? view : null, view === 'audience' ? 'collect_emails' : 'form');
    return json(response, 200, { submissions: submissions.map(row => ({ ...row, answers: readObject(row.answers) })) });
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
    json(response, 200, { user, profile: draft, links: userLinks.filter(link => !link.deleted_at).map(editorLink), clickTotals: clickTotals(user.id),
      deletedLinks: userLinks.filter(link => link.deleted_at).map(editorLink), published: published !== "",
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
      const { type, title, url, icon, layout, thumbnail, image_url, description, grid_size, extra_data, gatePassword, urlBlockStyles, imageBlockStyles } = await readJsonBody(request);
      const modType = type || 'link';
      // url is only required for clickable items (link, card, embed, banner with click)
      if (modType === 'link' && !url) {
        json(response, 400, { error: 'Keçid (URL) daxil edilməlidir.' });
        return;
      }
      const storedExtra = saveLinkExtra(modType, extra_data, gatePassword);
      const res = mutateLink(user, linkStyleChanges(modType, urlBlockStyles, imageBlockStyles), () => {
        const maxPos = db.prepare('SELECT MAX(position) as m FROM links WHERE user_id = ?').get(user.id)?.m ?? -1;
        return db.prepare(`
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
          storedExtra,
          maxPos + 1
        );
      });
      const newLink = db.prepare('SELECT * FROM links WHERE id = ?').get(res.lastInsertRowid);
      json(response, 201, { success: true, link: editorLink(newLink) });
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
      const { type, title, url, icon, layout, thumbnail, image_url, description, grid_size, extra_data, active, position, restore, gatePassword, urlBlockStyles, imageBlockStyles } = await readJsonBody(request);
      const previous = db.prepare("SELECT * FROM links WHERE user_id = ? AND id = ?").get(user.id, linkId);
      if (!previous) return json(response, 404, { error: "Blok tapılmadı." });
      const nextType = type ?? previous.type;
      const storedExtra = extra_data !== undefined || type !== undefined ? saveLinkExtra(nextType, extra_data ?? previous.extra_data, gatePassword, previous) : null;
      mutateLink(user, linkStyleChanges(nextType, urlBlockStyles, imageBlockStyles), () => db.prepare(`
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
        storedExtra,
        active !== undefined ? (active ? 1 : 0) : null,
        position !== undefined ? position : null,
        restore === true ? 1 : 0,
        linkId,
        user.id
      ));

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
        const baseLinks = published?.links || getLinks.all(targetUser.id);
        const totals = baseLinks.some(link => blockSettings(link)?.goal) ? clickTotals(targetUser.id) : {};
        const renderLinks = await Promise.all(baseLinks.map(async link => {
          if (blockSettings(link)?.goal) return { ...link, clickTotal: totals[link.id] || 0 };
          if (link.type !== "instagram" || !link.active || link.deleted_at) return link;
          const extra = readObject(link.extra_data);
          if (extra.instagramMode === "manual") return link;
          const username = instagramUsername(link.url || link.title);
          if (!username) return link;
          const feed = await getInstagramFeed(username);
          return { ...link, instagramPosts: feed.posts };
        }));
        const html = renderUserProfile(published ? { ...targetUser, name: published.name } : targetUser,
          published?.profile || draft, renderLinks, isOwner, isPreview);
        let visitorCookie;
        if (method === 'GET' && !isOwner && urlObj.searchParams.get('preview') !== '1') {
          const existingVisitor = parseCookies(request.headers.cookie).links_visitor;
          const visitor = /^[a-f0-9]{32}$/.test(existingVisitor || '') ? existingVisitor : randomBytes(16).toString('hex');
          if (visitor !== existingVisitor) visitorCookie = 'links_visitor=' + visitor + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000';
          db.prepare("INSERT OR IGNORE INTO profile_visitors (user_id, day, visitor) VALUES (?, date('now'), ?)").run(targetUser.id, visitor);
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
          ...(visitorCookie ? { 'Set-Cookie': visitorCookie } : {}),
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
