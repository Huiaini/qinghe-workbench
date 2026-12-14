/**
 * 青禾教学台 · Cloudflare Worker 正式版后端
 *
 * 接口契约（与本地 server/index.js 一致）：
 *   GET   /api/workspace  -> { revision, state }
 *   PUT   /api/workspace  -> 全量保存（首次保存）
 *   PATCH /api/workspace  -> 按顶层分区增量保存
 *
 * 秘钥即空间：
 *   每个人自己设一个秘钥，秘钥决定看到哪一份数据。
 *   同一个秘钥在任何设备打开都是同一份工作台；不同秘钥彼此不可见。
 *   首次用某个秘钥进来就是创建，之后输同一个秘钥就回到自己那份。
 *
 *   POST /__auth/open   { passcode } -> 打开已有工作台（不存在返回 404）
 *   POST /__auth/create { passcode } -> 用该秘钥新建工作台（已存在返回 409）
 *   GET  /__auth/logout              -> 清除本机会话
 *
 * 数据按 space_id 隔离存入 D1，先原子抢占版本号再写分区。
 */

const WORKSPACE = '/api/workspace';
const AUTH_OPEN = '/__auth/open';
const AUTH_CREATE = '/__auth/create';
const AUTH_LOGOUT = '/__auth/logout';

const SESSION_COOKIE = 'qh_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 天，过期后重输自己的秘钥
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 限流窗口
const LOGIN_MAX_FAILS = 10; // 窗口内允许的失败次数
const MAX_BODY = 64 * 1024 * 1024; // 与本地服务一致
const MIN_KEY_LENGTH = 8; // 秘钥同时是空间标识，太短容易与他人撞车

function json(code, body, extra = {}) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status: code,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });
}

/* --------------------------------- 秘钥 ---------------------------------- */

// 秘钥归一化：去首尾空白、全角转半角，避免输入法差异导致打不开自己的空间
function normalize(key) {
  return String(key ?? '')
    .normalize('NFKC')
    .trim();
}

let keyCache = { pepper: null, promise: null };
// 服务端 pepper 只存在于环境变量，不对外暴露。用它派生空间标识与会话签名密钥。
// 用直接 HMAC 而非 PBKDF2：Workers 免费版单请求 CPU 上限 10ms，迭代哈希会超限。
function pepperKey(pepper) {
  if (keyCache.pepper !== pepper) {
    keyCache = {
      pepper,
      promise: crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode('qinghe-workbench|space|v1|' + pepper),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
      ),
    };
  }
  return keyCache.promise;
}

function b64url(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function hmac(key, message) {
  return b64url(await crypto.subtle.sign('HMAC', await key, new TextEncoder().encode(message)));
}

// 空间标识 = 秘钥的单向摘要。相同秘钥 → 相同空间；无法从空间标识反推秘钥。
async function spaceIdFor(env, passcode) {
  return hmac(await pepperKey(env.ACCESS_PASSCODE), 'space|' + normalize(passcode));
}

/* --------------------------------- 会话 ---------------------------------- */

function cookieValue(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i === -1) continue;
    if (part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

async function readSession(request, env) {
  const raw = cookieValue(request, SESSION_COOKIE);
  if (!raw) return null;
  const parts = raw.split('.');
  if (parts.length !== 3) return null;
  const [spaceId, expiresText, signature] = parts;
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires <= Date.now()) return null;
  const expected = await hmac(await pepperKey(env.ACCESS_PASSCODE), spaceId + '.' + expiresText);
  return expected === signature ? spaceId : null;
}

function sessionHeader(spaceId, expires, signature, remember) {
  // SameSite=Lax：从聊天软件或其他站点点链接进入时仍带会话；仍阻断跨站 POST 携带凭证。
  // 默认不写 Max-Age，是「会话 Cookie」：关闭浏览器即被丢弃，下次打开必须重新输秘钥。
  // 只有勾选「在这台设备保持登录」时才写 Max-Age，变成 30 天持久 Cookie。
  return (
    `${SESSION_COOKIE}=${spaceId}.${expires}.${signature}; Path=/; HttpOnly; Secure; SameSite=Lax` +
    (remember ? `; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}` : '')
  );
}

/* --------------------------------- 数据库 --------------------------------- */

let schemaReady = null;
function ensureSchema(db) {
  schemaReady ??= (async () => {
    await db.batch([
      db.prepare(
        `CREATE TABLE IF NOT EXISTS spaces (
           space_id   TEXT PRIMARY KEY,
           revision   INTEGER NOT NULL,
           created_at INTEGER NOT NULL,
           last_seen  INTEGER NOT NULL
         )`,
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS space_data (
           space_id   TEXT NOT NULL,
           key        TEXT NOT NULL,
           value      TEXT NOT NULL,
           updated_at INTEGER NOT NULL,
           PRIMARY KEY (space_id, key)
         )`,
      ),
      db.prepare(
        `CREATE TABLE IF NOT EXISTS auth_failures (
           ip       TEXT PRIMARY KEY,
           fails    INTEGER NOT NULL,
           first_at INTEGER NOT NULL
         )`,
      ),
    ]);
  })().catch((error) => {
    schemaReady = null;
    throw error;
  });
  return schemaReady;
}

async function readWorkspace(db, spaceId) {
  const meta = await db.prepare('SELECT revision FROM spaces WHERE space_id = ?').bind(spaceId).first();
  if (!meta) return null;
  const revision = meta.revision ?? 0;
  if (!revision) return { revision: 0, state: null };
  const { results } = await db
    .prepare('SELECT key, value FROM space_data WHERE space_id = ?')
    .bind(spaceId)
    .all();
  const state = {};
  for (const row of results) state[row.key] = JSON.parse(row.value);
  return { revision, state };
}

function validate(state, patch) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error('Invalid workspace');
  // 全量保存时必须已完成引导；增量保存只含变化分区，可能不含 settings，不校验该项
  if (!patch && !state.settings?.onboarded) throw new Error('Invalid workspace');
  if (patch && state.settings !== undefined && (typeof state.settings !== 'object' || state.settings === null))
    throw new Error('Invalid workspace');
}

/**
 * 写入分区。put = { key: value }，remove = [key...]。
 * 先原子抢占版本号（乐观锁），成功后才写分区，避免并发脏写；
 * 分区写入失败则回退版本号。
 */
async function saveWorkspace(db, spaceId, { put, remove, expectedRevision }) {
  const now = Date.now();
  const claimed = await db
    .prepare('UPDATE spaces SET revision = revision + 1, last_seen = ? WHERE space_id = ? AND revision = ?')
    .bind(now, spaceId, expectedRevision)
    .run();

  if (!claimed.meta || claimed.meta.changes !== 1) {
    throw Object.assign(new Error('Stale revision'), { status: 409 });
  }

  const statements = [];
  for (const [key, value] of Object.entries(put)) {
    statements.push(
      db
        .prepare(
          `INSERT INTO space_data (space_id, key, value, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(space_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        )
        .bind(spaceId, key, JSON.stringify(value), now),
    );
  }
  for (const key of remove) {
    if (put[key] !== undefined) continue;
    statements.push(
      db.prepare('DELETE FROM space_data WHERE space_id = ? AND key = ?').bind(spaceId, key),
    );
  }

  try {
    if (statements.length) await db.batch(statements);
  } catch (error) {
    await db.prepare('UPDATE spaces SET revision = ? WHERE space_id = ?').bind(expectedRevision, spaceId).run();
    throw error;
  }
  return expectedRevision + 1;
}

/* --------------------------------- 登录页 --------------------------------- */

function loginPage(status = 401, notice = '') {
  const nonce = crypto.randomUUID().replaceAll('-', '');
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>青禾教学台 · 用你的秘钥打开</title>
<style>
  :root{color-scheme:light}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;
    background:#f5f3ec;color:#1f2a26;
    font-family:"PingFang SC","Microsoft YaHei",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
  .card{width:100%;max-width:380px;background:#fff;border-radius:18px;padding:32px 28px 26px;
    box-shadow:0 1px 2px rgba(16,102,91,.06),0 12px 32px -12px rgba(16,102,91,.22);
    border:1px solid rgba(16,102,91,.08)}
  .mark{width:48px;height:48px;border-radius:14px;background:#10665b;display:flex;align-items:center;justify-content:center;margin-bottom:18px}
  h1{margin:0 0 6px;font-size:19px;font-weight:600}
  .sub{margin:0 0 20px;font-size:13.5px;line-height:1.65;color:#5d6b66}
  form{display:flex;flex-direction:column;gap:10px}
  input{width:100%;height:44px;padding:0 14px;font-size:15px;font-family:inherit;color:#1f2a26;
    background:#fbfaf6;border:1px solid #dcd8cc;border-radius:11px;outline:none;
    transition:border-color .15s,box-shadow .15s}
  input:focus{border-color:#10665b;box-shadow:0 0 0 3px rgba(16,102,91,.12);background:#fff}
  button{height:44px;font-size:15px;font-weight:500;font-family:inherit;color:#fff;background:#10665b;
    border:0;border-radius:11px;cursor:pointer;transition:background .15s}
  button:hover:not(:disabled){background:#0c5148}
  button:disabled{opacity:.6;cursor:default}
  .link{margin-top:14px;font-size:13px;line-height:1.7;color:#5d6b66}
  .link button{all:unset;color:#10665b;font:inherit;font-size:13px;cursor:pointer;
    text-decoration:underline;text-underline-offset:2px}
  .link button:hover{color:#0c5148}
  .notice{margin:0 0 14px;padding:10px 12px;border-radius:10px;background:#eef6f2;color:#0f5a50;font-size:13px;line-height:1.6}
  .msg{min-height:20px;margin:12px 0 0;font-size:13px;line-height:1.6;color:#b3261e}
  .msg.ok{color:#10665b}
  .hint{margin:16px 0 0;font-size:12px;line-height:1.65;color:#8b968f}
  .remember{display:flex;align-items:center;gap:8px;font-size:13px;line-height:1.5;color:#5d6b66;
    padding:2px;cursor:pointer;user-select:none}
  .remember input{flex:none;width:16px;height:16px;margin:0;padding:0;accent-color:#10665b;cursor:pointer}
</style>
</head>
<body>
<main class="card">
  <div class="mark" aria-hidden="true">
    <svg width="26" height="26" viewBox="0 0 48 48" fill="none">
      <path d="M8 14q17 1 17 17Q9 29 8 14" fill="#b5e5cd"/>
      <path d="M8 30c9-1 13 3 16 6 1-8 8-14 17-14-1 11-9 16-17 18-6-4-12-4-16-4z" fill="#fff"/>
      <circle cx="30" cy="14" r="6" fill="#ffd594"/>
    </svg>
  </div>
  <h1>青禾教学台</h1>
  <p class="sub">输入你自己的秘钥，打开你那一份工作台。</p>
  ${notice ? `<p class="notice">${notice}</p>` : ''}
  <form id="f">
    <label for="k" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">你的秘钥</label>
    <input id="k" name="passcode" type="password" placeholder="你的秘钥" autocomplete="current-password" required autofocus>
    <label class="remember"><input id="r" type="checkbox">在这台设备上保持登录 30 天</label>
    <button id="open" type="submit">打开工作台</button>
  </form>
  <p class="link">还没有工作台？<button id="create" type="button">用这个秘钥新建一个</button></p>
  <p class="msg" id="m" role="alert"></p>
  <p class="hint">秘钥就是你这份数据的名字：换设备输同一个秘钥，看到的是同一份。忘记无法找回，也请勿与他人共用同一个秘钥。<br>不勾选「保持登录」时，关闭浏览器后需要重新输入秘钥；在办公室、机房等共用电脑上建议不勾选。</p>
</main>
<script nonce="${nonce}">
const form = document.getElementById('f');
const input = document.getElementById('k');
const remember = document.getElementById('r');
const openBtn = document.getElementById('open');
const createBtn = document.getElementById('create');
const message = document.getElementById('m');

function say(text, ok) {
  message.textContent = text;
  message.className = ok ? 'msg ok' : 'msg';
}
function busy(on) {
  openBtn.disabled = on;
  createBtn.disabled = on;
  openBtn.textContent = on ? '处理中…' : '打开工作台';
}

async function call(path) {
  const key = input.value.trim();
  if (!key) { input.focus(); return; }
  busy(true);
  say('');
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: key, remember: remember.checked }),
    });
    if (response.ok) { location.replace('/'); return; }
    if (response.status === 404) say('没有这个秘钥对应的工作台。确认没输错，就用下面「新建」开始。');
    else if (response.status === 409) say('这个秘钥已经有工作台了，直接点「打开工作台」。');
    else if (response.status === 429) say('尝试次数过多，请 15 分钟后再试。');
    else if (response.status === 400) say('秘钥至少 ${MIN_KEY_LENGTH} 位，建议用一句自己好记的话。');
    else say('暂时无法验证，请稍后重试。');
  } catch {
    say('网络异常，请重试。');
  }
  busy(false);
}

form.addEventListener('submit', (event) => { event.preventDefault(); call('${AUTH_OPEN}'); });
createBtn.addEventListener('click', () => call('${AUTH_CREATE}'));
</script>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; connect-src 'self'; img-src 'self' data:; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
}

async function recordFailure(db, ip) {
  const now = Date.now();
  await db
    .prepare(
      `INSERT INTO auth_failures (ip, fails, first_at) VALUES (?, 1, ?)
       ON CONFLICT(ip) DO UPDATE SET
         fails    = CASE WHEN ? - first_at < ? THEN fails + 1 ELSE 1 END,
         first_at = CASE WHEN ? - first_at < ? THEN first_at ELSE ? END`,
    )
    .bind(ip, now, now, LOGIN_WINDOW_MS, now, LOGIN_WINDOW_MS, now)
    .run();
}

async function handleAuth(request, env, mode) {
  if (request.method !== 'POST') return json(405, {});

  const db = env.qinghe_workspace;
  if (!db) return json(500, {});
  await ensureSchema(db);

  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const now = Date.now();

  const failure = await db
    .prepare('SELECT fails, first_at FROM auth_failures WHERE ip = ?')
    .bind(ip)
    .first();
  if (failure && now - failure.first_at < LOGIN_WINDOW_MS && failure.fails >= LOGIN_MAX_FAILS) {
    const retry = Math.max(1, Math.ceil((failure.first_at + LOGIN_WINDOW_MS - now) / 1000));
    return json(429, { error: 'too_many_attempts' }, { 'Retry-After': String(retry) });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, {});
  }

  const passcode = normalize(body?.passcode);
  if (passcode.length < MIN_KEY_LENGTH) return json(400, { error: 'key_too_short' });

  const spaceId = await spaceIdFor(env, passcode);
  const existing = await db.prepare('SELECT revision FROM spaces WHERE space_id = ?').bind(spaceId).first();

  if (mode === 'open') {
    if (!existing) {
      await recordFailure(db, ip);
      return json(404, { error: 'not_found' });
    }
    await db.prepare('UPDATE spaces SET last_seen = ? WHERE space_id = ?').bind(now, spaceId).run();
  } else {
    if (existing) return json(409, { error: 'exists' });
    await db
      .prepare(
        `INSERT INTO spaces (space_id, revision, created_at, last_seen) VALUES (?, 0, ?, ?)
         ON CONFLICT(space_id) DO NOTHING`,
      )
      .bind(spaceId, now, now)
      .run();
  }

  await db.prepare('DELETE FROM auth_failures WHERE ip = ?').bind(ip).run();

  const expires = Date.now() + SESSION_TTL_MS;
  const signature = await hmac(await pepperKey(env.ACCESS_PASSCODE), spaceId + '.' + expires);
  return json(200, { ok: true }, {
    'Set-Cookie': sessionHeader(spaceId, expires, signature, body?.remember === true),
  });
}

function handleLogout() {
  return new Response(null, {
    status: 303,
    headers: {
      Location: '/?out=1',
      'Set-Cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
      'Cache-Control': 'no-store',
    },
  });
}

/* ---------------------------------- 接口 ---------------------------------- */

async function handleApi(request, env, spaceId) {
  const db = env.qinghe_workspace;
  if (!db) return json(500, {});
  await ensureSchema(db);

  if (request.headers.get('x-workstation') !== '1') return json(403, {});

  if (request.method === 'GET') {
    const data = await readWorkspace(db, spaceId);
    if (!data) return json(401, {});
    return json(200, data);
  }

  if (!['PUT', 'PATCH'].includes(request.method)) return json(405, {});

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) return json(405, {});

  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_BODY) return json(413, {});

  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, {});
  }

  const { state, revision, removed } = body ?? {};
  const patch = request.method === 'PATCH';

  if (patch && !Array.isArray(removed)) return json(400, {});
  if (!Number.isInteger(revision) || revision < 0) return json(400, {});

  try {
    validate(state, patch);
  } catch {
    return json(400, {});
  }

  try {
    const next = await saveWorkspace(db, spaceId, {
      put: state,
      remove: patch ? removed : [],
      expectedRevision: revision,
    });
    return json(200, { revision: next });
  } catch (error) {
    if (error.status === 409) return json(409, {});
    return json(error.status || 500, {});
  }
}

/* --------------------------------- 入口 ---------------------------------- */

function configMissing() {
  return new Response('服务端尚未配置空间 pepper：请执行 wrangler secret put ACCESS_PASSCODE 后重新部署。', {
    status: 503,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // pepper 未配置则整体拒绝，避免空间标识失去服务端保护
    if (!env.ACCESS_PASSCODE) return configMissing();

    try {
      if (path === AUTH_LOGOUT) return handleLogout();
      if (path === AUTH_OPEN) return await handleAuth(request, env, 'open');
      if (path === AUTH_CREATE) return await handleAuth(request, env, 'create');

      const spaceId = await readSession(request, env);
      if (!spaceId) {
        const wantsHtml =
          request.method === 'GET' && (request.headers.get('Accept') || '').includes('text/html');
        return wantsHtml
          ? loginPage(401, url.searchParams.has('out') ? '已退出并锁定。请输入秘钥重新打开工作台。' : '')
          : json(401, { error: 'unauthorized' });
      }

      if (path === WORKSPACE) return await handleApi(request, env, spaceId);
      return env.ASSETS.fetch(request);
    } catch {
      return json(500, {});
    }
  },
};
