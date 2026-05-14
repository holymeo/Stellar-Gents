import http from 'node:http';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  defaultFilters,
  getFilterSettings,
  getSecuritySettings,
  restoreDefaultFilterSettings,
  saveFilterSettings,
  saveSecuritySettings
} from './settings-state.mjs';
import {
  primaryDisplayName
} from '../js/core/profile-identities.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const ARCHIVE_DIR = path.join(ROOT, 'assets', 'archive');
const PROFILE_DIR = path.join(ARCHIVE_DIR, 'u');
const IMAGE_DIR = path.join(ARCHIVE_DIR, 'i');
const TRASH_DIR = path.join(ARCHIVE_DIR, 'trash');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4173);
// Local access mode is retained until the app is shut down.
const SESSION_TTL_MS = Number.POSITIVE_INFINITY;
const sessions = new Map();

const sampleProfiles = [
  ['aiden.voss', 'Aiden Voss', 'Digital artist and visual storyteller crafting bold, cinematic worlds.', 'Brazil', 'BR', '1996-06-14', ['Graphic Design', 'Real Life', 'Game']],
  ['kai.morrison', 'Kai Morrison', 'Portrait model focused on clean movement, editorial light, and quiet strength.', 'United States', 'US', '1993-02-07', ['Real Life', 'Game']],
  ['luca.romano', 'Luca Romano', 'Studio photographer building sculptural masculine compositions.', 'Italy', 'IT', '1997-10-19', ['Real Life', 'Statue - Sculpture']],
  ['ethan.blake', 'Ethan Blake', 'Independent creator with athletic portrait and street editorial projects.', 'United Kingdom', 'GB', '1999-04-21', ['Homoerotic Art', 'Real Life']],
  ['ren.ito', 'Ren Ito', 'Concept artist mixing graphic marks, neon shadows, and future-form portraiture.', 'Japan', 'JP', '1998-12-03', ['Graphic Design', 'Game']],
  ['mason.cole', 'Mason Cole', 'Archive contributor focused on minimal black-and-white profile studies.', 'Germany', 'DE', '1997-08-27', ['Graphic Design', 'Statue - Sculpture']]
];

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function idToken(prefix = 'holymeo') {
  return `${prefix}${crypto.randomBytes(8).toString('base64url')}`;
}

function jsonResponse(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  });
  res.end(body);
}

function errorResponse(res, status, message, details = undefined) {
  jsonResponse(res, status, { error: message, details });
}

function createSession(role) {
  pruneSessions();
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(token, {
    userId: 'holymeo',
    role,
    createdAt: Date.now()
  });
  return token;
}

function getSession(req) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1];
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() - session.createdAt > SESSION_TTL_MS) {
    sessions.delete(token);
    return null;
  }
  return { ...session, token };
}

function requireSession(req, res, role = '') {
  const session = getSession(req);
  if (!session) {
    errorResponse(res, 401, 'Phiên đăng nhập không hợp lệ');
    return null;
  }
  if (role && session.role !== role) {
    errorResponse(res, 403, 'Bạn không có quyền thực hiện thao tác này');
    return null;
  }
  return session;
}

function pruneSessions() {
  const now = Date.now();
  for (const [token, session] of sessions.entries()) {
    if (now - session.createdAt > SESSION_TTL_MS) sessions.delete(token);
  }
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 80 * 1024 * 1024) {
      throw new Error('Request body is too large.');
    }
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function ensureDirs() {
  await Promise.all([PROFILE_DIR, IMAGE_DIR, TRASH_DIR].map((dir) => fs.mkdir(dir, { recursive: true })));
  await seedArchive();
}

async function readJson(filePath, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function listJson(dir) {
  await fs.mkdir(dir, { recursive: true });
  const files = await fs.readdir(dir);
  const rows = await Promise.all(
    files.filter((file) => file.endsWith('.json')).map((file) => readJson(path.join(dir, file)))
  );
  return rows.filter(Boolean);
}

async function seedArchive() {
  const profiles = await listJson(PROFILE_DIR);
  if (!profiles.length) {
    await Promise.all(sampleProfiles.map(([userName, displayName, bio, countryName, countryCode, birthdate, art], index) => writeJson(
      path.join(PROFILE_DIR, `${userName}.json`),
      {
        userName,
        displayName,
        bio,
        appearance: index % 2 ? 'Sharp jawline, lean athletic build' : 'Curly dark hair, athletic build',
        birthdate,
        country: countryName,
        locationDetail: countryName,
        categories: ['Cinematic', 'Minimal', 'Editorial'].slice(0, 2 + (index % 2)),
        art,
        webLinks: [
          { platform: 'X', url: `https://x.com/${userName}` },
          { platform: 'Instagram', url: `https://www.instagram.com/${userName.replace('.', '')}` }
        ],
        avatarImageId: '',
        createdAt: new Date(Date.UTC(2024, 4, 3 + index)).toISOString(),
        updatedAt: new Date(Date.UTC(2024, 4, 12 - index)).toISOString()
      }
    )));
  }

  const images = await listJson(IMAGE_DIR);
  if (!images.length) {
    const artCycle = ['Graphic Design', 'Real Life', 'Graphic Design', 'Homoerotic Art', 'Statue - Sculpture', 'Game'];
    const tags = ['Poster', 'Studio', 'Minimal', 'Outdoor', 'Toy', 'Sketch'];
    const seededProfiles = await listJson(PROFILE_DIR);
    await Promise.all(seededProfiles.map(async (profile, index) => {
      const id = `holymeo${Buffer.from(profile.userName).toString('base64url').slice(0, 10)}`;
      const fileName = `${id}_01.svg`;
      await fs.writeFile(path.join(IMAGE_DIR, fileName), makeSampleSvg(index, profile.displayName), 'utf8');
      await writeJson(path.join(IMAGE_DIR, `${id}.json`), {
        id,
        contributors: [{ role: 'Artist', userName: profile.userName }],
        caption: `${profile.displayName} archive study ${index + 1}`,
        time: { year: '2024', month: '05', day: String(12 - index).padStart(2, '0'), date: `2024-05-${String(12 - index).padStart(2, '0')}` },
        art: artCycle[index % artCycle.length],
        tags: [tags[index % tags.length]],
        webUpload: ['X', 'Instagram'],
        files: [{ fileName, originalName: `${profile.userName}.svg`, mime: 'image/svg+xml', url: `/assets/archive/i/${fileName}` }],
        createdAt: new Date(Date.UTC(2024, 4, 12 - index)).toISOString(),
        updatedAt: new Date(Date.UTC(2024, 4, 12 - index)).toISOString()
      });
      const avatarPatch = await readJson(path.join(PROFILE_DIR, `${profile.userName}.json`));
      avatarPatch.avatarImageId = id;
      await writeJson(path.join(PROFILE_DIR, `${profile.userName}.json`), avatarPatch);
    }));
  }
}

function makeSampleSvg(index, label) {
  const gold = ['#f6c542', '#b98b22', '#ffe27c'][index % 3];
  const red = ['#e11d2e', '#9f1239', '#ef4444'][index % 3];
  const initials = label.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1200" role="img" aria-label="${escapeXml(label)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#070707"/>
      <stop offset="0.55" stop-color="#181818"/>
      <stop offset="1" stop-color="#050505"/>
    </linearGradient>
    <radialGradient id="halo" cx="48%" cy="34%" r="42%">
      <stop offset="0" stop-color="${gold}" stop-opacity="0.58"/>
      <stop offset="0.54" stop-color="${gold}" stop-opacity="0.16"/>
      <stop offset="1" stop-color="${gold}" stop-opacity="0"/>
    </radialGradient>
    <filter id="grain"><feTurbulence baseFrequency="0.75" numOctaves="2" seed="${index + 4}"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 0.08"/></feComponentTransfer></filter>
  </defs>
  <rect width="900" height="1200" fill="url(#bg)"/>
  <rect width="900" height="1200" filter="url(#grain)"/>
  <circle cx="440" cy="410" r="305" fill="url(#halo)" stroke="${gold}" stroke-opacity="0.55" stroke-width="3"/>
  <path d="M320 360c20-115 148-176 261-92 68 50 68 137 27 207-36 61-40 102-4 170 31 59 71 142 81 230H244c13-97 57-166 90-224 36-64 21-106-2-166-15-39-20-80-12-125z" fill="#111" stroke="#2d2d2d" stroke-width="8"/>
  <path d="M316 370c44-123 205-160 294-42-67 10-94 39-116 96-37-34-91-54-178-54z" fill="#080808"/>
  <path d="M280 640c118-15 251-9 388 28" stroke="${red}" stroke-width="36" stroke-linecap="round" opacity="0.82"/>
  <path d="M252 612c132 38 284 51 456 41" stroke="${red}" stroke-width="9" opacity="0.9"/>
  <text x="450" y="1040" text-anchor="middle" font-family="Arial, sans-serif" font-size="86" fill="#eeeeee" font-weight="700">${escapeXml(initials)}</text>
  <text x="450" y="1116" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" fill="${gold}">${escapeXml(label)}</text>
</svg>`;
}

function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char]);
}

async function getBootstrap(role = 'Administrator') {
  const [profiles, images, summary] = await Promise.all([
    listJson(PROFILE_DIR),
    listJson(IMAGE_DIR),
    storageSummary()
  ]);
  const filters = getFilterSettings();
  const security = getSecuritySettings();
  const trash = role === 'Administrator' ? await listJson(TRASH_DIR) : [];
  if (role !== 'Administrator') {
    summary.trashBytes = 0;
    summary.trashItems = 0;
  }
  return {
    profiles: profiles.sort((a, b) => primaryDisplayName(a).localeCompare(primaryDisplayName(b))),
    images: images.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    filters,
    trash: trash.sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt))),
    security: {
      defaultAdminPasswordChanged: Boolean(security.defaultAdminPasswordChanged),
      defaultClientPasswordChanged: Boolean(security.defaultClientPasswordChanged)
    },
    summary
  };
}

async function storageSummary() {
  const [imageStats, profileStats, trashStats, imageMeta, profileMeta] = await Promise.all([
    dirStats(IMAGE_DIR, (file) => !file.endsWith('.json')),
    dirStats(PROFILE_DIR),
    dirStats(TRASH_DIR),
    dirStats(IMAGE_DIR, (file) => file.endsWith('.json')),
    dirStats(PROFILE_DIR, (file) => file.endsWith('.json'))
  ]);
  return {
    totalBytes: imageStats.bytes + profileStats.bytes + trashStats.bytes,
    imageBytes: imageStats.bytes,
    imageMetadataBytes: imageMeta.bytes,
    profileMetadataBytes: profileMeta.bytes,
    trashBytes: trashStats.bytes,
    imageFiles: imageStats.files,
    imageRecords: imageMeta.files,
    profileRecords: profileMeta.files,
    trashItems: trashStats.files
  };
}

async function dirStats(dir, filter = () => true) {
  let bytes = 0;
  let files = 0;
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const entryPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const child = await dirStats(entryPath, filter);
        bytes += child.bytes;
        files += child.files;
      } else if (filter(entry.name)) {
        const stat = await fs.stat(entryPath);
        bytes += stat.size;
        files += 1;
      }
    }
  } catch {
    return { bytes, files };
  }
  return { bytes, files };
}

async function handleApi(req, res, url) {
  const route = url.pathname.replace(/^\/api\/?/, '');
  if (req.method === 'GET' && route === 'health') {
    return jsonResponse(res, 200, { ok: true });
  }
  if (req.method === 'GET' && route === 'bootstrap') {
    const session = requireSession(req, res);
    if (!session) return;
    return jsonResponse(res, 200, await getBootstrap(session.role));
  }
  if (req.method === 'POST' && route === 'login') {
    const body = await readBody(req);
    if (body.id !== 'holymeo') return errorResponse(res, 401, 'ID không hợp lệ');
    const security = getSecuritySettings();
    if (sha256(body.password) === security.adminPasswordHash) {
      return jsonResponse(res, 200, { userId: 'holymeo', role: 'Administrator', token: createSession('Administrator') });
    }
    if (sha256(body.password || '') === security.clientPasswordHash) {
      return jsonResponse(res, 200, { userId: 'holymeo', role: 'Client', token: createSession('Client') });
    }
    return errorResponse(res, 401, 'Mật khẩu không đúng');
  }
  if (req.method === 'POST' && route === 'profiles') {
    if (!requireSession(req, res, 'Administrator')) return;
    return saveProfile(res, await readBody(req), false);
  }
  if (req.method === 'PUT' && route.startsWith('profiles/')) {
    if (!requireSession(req, res, 'Administrator')) return;
    return saveProfile(res, await readBody(req), true, decodeURIComponent(route.slice(9)));
  }
  if (req.method === 'DELETE' && route.startsWith('profiles/')) {
    if (!requireSession(req, res, 'Administrator')) return;
    return removeProfile(res, decodeURIComponent(route.slice(9)));
  }
  if (req.method === 'POST' && route === 'images') {
    if (!requireSession(req, res, 'Administrator')) return;
    return saveImage(res, await readBody(req), false);
  }
  if (req.method === 'PUT' && route.startsWith('images/')) {
    if (!requireSession(req, res, 'Administrator')) return;
    return saveImage(res, await readBody(req), true, decodeURIComponent(route.slice(7)));
  }
  if (req.method === 'DELETE' && route.startsWith('images/')) {
    if (!requireSession(req, res, 'Administrator')) return;
    return removeImage(res, decodeURIComponent(route.slice(7)));
  }
  if (req.method === 'PUT' && route === 'filters') {
    if (!requireSession(req, res, 'Administrator')) return;
    const body = await readBody(req);
    saveFilterSettings(normalizeFilters(body));
    return jsonResponse(res, 200, await getBootstrap());
  }
  if (req.method === 'POST' && route === 'settings/security') {
    if (!requireSession(req, res, 'Administrator')) return;
    return updateSecurity(res, await readBody(req));
  }
  if (req.method === 'POST' && route === 'restore-defaults') {
    if (!requireSession(req, res, 'Administrator')) return;
    restoreDefaultFilterSettings();
    return jsonResponse(res, 200, await getBootstrap());
  }
  if (req.method === 'POST' && route.startsWith('trash/restore/')) {
    if (!requireSession(req, res, 'Administrator')) return;
    return restoreTrash(res, decodeURIComponent(route.slice(14)));
  }
  if (req.method === 'DELETE' && route === 'trash/permanent') {
    if (!requireSession(req, res, 'Administrator')) return;
    return deleteTrash(res, await readBody(req));
  }
  if (req.method === 'POST' && route === 'shutdown') {
    if (!requireSession(req, res)) return;
    jsonResponse(res, 200, { ok: true, message: 'Stellar Gents server is shutting down.' });
    setTimeout(() => process.exit(0), 250);
    return;
  }
  return errorResponse(res, 404, 'API route not found');
}

function normalizeFilters(body) {
  const fallback = defaultFilters();
  return {
    countries: uniqueList(body.countries, fallback.countries),
    art: uniqueList(body.art, fallback.art),
    tagsByArt: Object.fromEntries(Object.entries(body.tagsByArt || fallback.tagsByArt).map(([key, value]) => [key, uniqueList(value, [])])),
    webUpload: uniqueList(body.webUpload, fallback.webUpload),
    contributorRoles: uniqueList(body.contributorRoles, fallback.contributorRoles)
  };
}

function uniqueList(value, fallback) {
  const rows = Array.isArray(value) ? value : fallback;
  return [...new Set(rows.map((item) => String(item).trim()).filter(Boolean))];
}

async function saveProfile(res, body, isEdit, existingUserName = '') {
  const profile = normalizeProfile(body, existingUserName || body.userName);
  if (!profile.userName) return errorResponse(res, 400, 'User Name là bắt buộc');
  if (!profile.displayName) return errorResponse(res, 400, 'Display Name là bắt buộc');
  if (!profile.country) return errorResponse(res, 400, 'Country là bắt buộc');
  if (!profile.art.length) return errorResponse(res, 400, 'Profile cần ít nhất một Art');
  const target = path.join(PROFILE_DIR, `${profile.userName}.json`);
  if (!isEdit) {
    try {
      await fs.access(target);
      return errorResponse(res, 409, 'User Name đã tồn tại');
    } catch {
      // Create path is available.
    }
  }
  const previous = await readJson(target, {});
  await writeJson(target, { ...previous, ...profile, updatedAt: new Date().toISOString(), createdAt: previous.createdAt || new Date().toISOString() });
  return jsonResponse(res, 200, await getBootstrap());
}

function normalizeProfile(body, userName) {
  const identities = normalizeProfileIdentities(body, userName || body.userName);
  return {
    ...identities,
    bio: String(body.bio || '').trim(),
    appearance: String(body.appearance || '').trim(),
    birthdate: String(body.birthdate || '').trim(),
    country: String(body.country || '').trim(),
    locationDetail: String(body.locationDetail || '').trim(),
    categories: uniqueList(body.categories || [], []),
    art: uniqueList(body.art || [], []),
    webLinks: Array.isArray(body.webLinks) ? body.webLinks.map((link) => ({
      platform: String(link.platform || '').trim(),
      url: String(link.url || '').trim()
    })).filter((link) => link.platform || link.url) : [],
    avatarImageId: String(body.avatarImageId || '').trim()
  };
}

function normalizeProfileIdentities(body, canonicalUserName) {
  const normalizedDisplayNames = uniqueList([...(Array.isArray(body.displayNames) ? body.displayNames : []), body.displayName], []);
  const canonical = slug(canonicalUserName || body.userName);
  const normalizedUserNames = uniqueList([
    ...(Array.isArray(body.userNames) ? body.userNames : []),
    body.userName,
    canonical
  ].map(slug), []);
  return {
    userName: canonical || normalizedUserNames[0] || '',
    displayName: normalizedDisplayNames[0] || '',
    displayNames: normalizedDisplayNames,
    userNames: normalizedUserNames,
    primaryDisplayName: normalizedDisplayNames[0] || '',
    primaryUserName: normalizedUserNames[0] || ''
  };
}

function slug(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
}

async function removeProfile(res, userName) {
  const filePath = path.join(PROFILE_DIR, `${slug(userName)}.json`);
  const profile = await readJson(filePath);
  if (!profile) return errorResponse(res, 404, 'Profile không tồn tại');
  const trash = {
    id: idToken('trash'),
    type: 'profile',
    label: profile.displayName || profile.userName,
    payload: profile,
    deletedAt: new Date().toISOString()
  };
  await writeJson(path.join(TRASH_DIR, `${trash.id}.json`), trash);
  await fs.unlink(filePath);
  return jsonResponse(res, 200, await getBootstrap());
}

async function saveImage(res, body, isEdit, imageId = '') {
  const id = isEdit ? imageId : idToken('holymeo');
  const previous = isEdit ? await readJson(path.join(IMAGE_DIR, `${id}.json`), {}) : {};
  if (isEdit && !previous.id) return errorResponse(res, 404, 'Image không tồn tại');
  const files = [...(previous.files || [])];
  if (Array.isArray(body.files) && body.files.length) {
    for (let index = 0; index < body.files.length; index += 1) {
      files.push(await persistUpload(id, body.files[index], files.length + 1));
    }
  }
  if (!files.length) return errorResponse(res, 400, 'Cần chọn ít nhất một file ảnh');
  const contributors = Array.isArray(body.contributors) ? body.contributors.map((row) => ({
    role: String(row.role || 'Artist').trim(),
    userName: slug(row.userName)
  })).filter((row) => row.role && row.userName) : [];
  if (!contributors.length) return errorResponse(res, 400, 'Contributor Role cần ít nhất một Label và Value');
  const image = {
    id,
    contributors,
    caption: String(body.caption || '').trim(),
    time: body.time || { date: '', year: '', month: '', day: '' },
    art: String(body.art || '').trim(),
    tags: uniqueList(body.tags || [], []),
    webUpload: uniqueList(body.webUpload || [], []),
    files,
    createdAt: previous.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  if (!image.art) return errorResponse(res, 400, 'Art là bắt buộc');
  if (!image.tags.length) return errorResponse(res, 400, 'Tag cần ít nhất một bản ghi');
  if (!image.webUpload.length) return errorResponse(res, 400, 'Web Upload cần ít nhất một bản ghi');
  await writeJson(path.join(IMAGE_DIR, `${id}.json`), image);
  return jsonResponse(res, 200, await getBootstrap());
}

async function persistUpload(id, file, ordinal) {
  const match = String(file.dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error('File upload không hợp lệ');
  const mime = match[1];
  const ext = extensionForMime(mime, file.name);
  const fileName = `${id}_${String(ordinal).padStart(2, '0')}.${ext}`;
  await fs.writeFile(path.join(IMAGE_DIR, fileName), Buffer.from(match[2], 'base64'));
  return {
    fileName,
    originalName: String(file.name || fileName),
    mime,
    url: `/assets/archive/i/${fileName}`
  };
}

function extensionForMime(mime, originalName = '') {
  const ext = path.extname(originalName).replace('.', '').toLowerCase();
  if (ext && /^[a-z0-9]+$/.test(ext)) return ext;
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/gif') return 'gif';
  if (mime === 'image/svg+xml') return 'svg';
  return 'jpg';
}

async function removeImage(res, id) {
  const filePath = path.join(IMAGE_DIR, `${id}.json`);
  const image = await readJson(filePath);
  if (!image) return errorResponse(res, 404, 'Image không tồn tại');
  const trash = {
    id: idToken('trash'),
    type: 'image',
    label: image.caption || image.id,
    payload: image,
    deletedAt: new Date().toISOString()
  };
  await writeJson(path.join(TRASH_DIR, `${trash.id}.json`), trash);
  await fs.unlink(filePath);
  return jsonResponse(res, 200, await getBootstrap());
}

async function restoreTrash(res, trashId) {
  const trashPath = path.join(TRASH_DIR, `${trashId}.json`);
  const item = await readJson(trashPath);
  if (!item) return errorResponse(res, 404, 'Trash item không tồn tại');
  if (item.type === 'profile') await writeJson(path.join(PROFILE_DIR, `${item.payload.userName}.json`), item.payload);
  if (item.type === 'image') await writeJson(path.join(IMAGE_DIR, `${item.payload.id}.json`), item.payload);
  await fs.unlink(trashPath);
  return jsonResponse(res, 200, await getBootstrap());
}

async function deleteTrash(res, body) {
  const ids = Array.isArray(body.ids) ? body.ids : [];
  for (const id of ids) {
    const trashPath = path.join(TRASH_DIR, `${id}.json`);
    const item = await readJson(trashPath);
    if (!item) continue;
    if (item.type === 'image') {
      for (const file of item.payload.files || []) {
        const fileName = imageArchiveFileName(file);
        if (fileName) await fs.unlink(path.join(IMAGE_DIR, fileName)).catch(() => {});
      }
    }
    await fs.unlink(trashPath).catch(() => {});
  }
  return jsonResponse(res, 200, await getBootstrap());
}

function imageArchiveFileName(file) {
  const value = file?.fileName || file?.storedName || file?.path || file?.url || '';
  const normalized = String(value).replaceAll('\\', '/').split(/[?#]/)[0];
  return normalized.split('/').pop() || '';
}

async function updateSecurity(res, body) {
  const security = getSecuritySettings();
  const isClient = body.targetRole === 'Client';
  const hashKey = isClient ? 'clientPasswordHash' : 'adminPasswordHash';
  const changedKey = isClient ? 'defaultClientPasswordChanged' : 'defaultAdminPasswordChanged';
  const defaultPassword = isClient ? '' : '123456789';
  if (sha256(body.currentPassword || '') !== security[hashKey]) return errorResponse(res, 401, 'Mật khẩu hiện tại không đúng');
  if (!body.newPassword || body.newPassword !== body.confirmPassword) return errorResponse(res, 400, 'Xác nhận mật khẩu mới không khớp');
  saveSecuritySettings({
    [hashKey]: sha256(body.newPassword),
    [changedKey]: body.newPassword !== defaultPassword
  });
  return jsonResponse(res, 200, await getBootstrap());
}

async function serveStatic(req, res, url) {
  const requestPath = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const target = path.normalize(path.join(ROOT, requestPath));
  const relative = path.relative(ROOT, target);
  if (relative.startsWith('..') || path.isAbsolute(relative)) return errorResponse(res, 403, 'Forbidden');
  if (isPrivateStaticPath(relative, target)) return errorResponse(res, 403, 'Forbidden');
  try {
    const stat = await fs.stat(target);
    if (stat.isDirectory()) return errorResponse(res, 404, 'Not found');
    res.writeHead(200, { 'content-type': contentType(target) });
    createReadStream(target).pipe(res);
  } catch {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    createReadStream(path.join(ROOT, 'index.html')).pipe(res);
  }
}

function isPrivateStaticPath(relative, target) {
  const normalized = relative.replaceAll(path.sep, '/').toLowerCase();
  if (normalized.startsWith('assets/archive/trash/')) return true;
  if (normalized.startsWith('assets/archive/u/')) return true;
  return normalized.startsWith('assets/archive/i/') && path.extname(target).toLowerCase() === '.json';
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.ttf': 'font/ttf'
  }[ext] || 'application/octet-stream';
}

await ensureDirs();

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return await serveStatic(req, res, url);
  } catch (error) {
    return errorResponse(res, 500, error.message || 'Internal server error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Stellar Gents running at http://${HOST}:${PORT}`);
});
