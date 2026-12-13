import { workspaceFile, features, themes, workspacePath, defaultPort } from '../src/config/distribution.js';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/dist/'+workspaceFile,'dist/'+workspaceFile],
  ['/dist/app.js', 'dist/app.js'],
  ...Object.values(features).map(({ file }) => ['/dist/' + file, 'dist/' + file]),
  ...['app', ...Object.keys(themes)].map((name) => ['/dist/' + name + '.css', 'dist/' + name + '.css']),
]);

export async function start({ port = defaultPort, filename = resolve(root, 'data/teacher.sqlite') } = {}) {
  await mkdir(resolve(filename, '..'), { recursive: true });
  const store = openDatabase(filename);
  const server = createServer(async (req, res) => {
    const reply = (code, body, type = 'application/json') => {
      res.writeHead(code, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': res.hasHeader('ETag') ? 'private, no-cache' : 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Cross-Origin-Resource-Policy': 'same-origin',
      });
      res.end(body);
    };
    const host = '127.0.0.1:' + server.address().port;
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== 'http://' + host))
      return reply(403, '{}');
    const path = req.url.split('?')[0];
    try {
      if (req.method === 'GET' && files.has(path)) {
        const file = files.get(path);
        const mime = file.endsWith('.css')
          ? 'text/css'
          : file.endsWith('.js')
            ? 'text/javascript'
            : 'text/html';
        const pathOnDisk = resolve(root, file);
        if (mime !== 'text/html') {
          const { size, mtimeMs } = await stat(pathOnDisk);
          const tag = 'W/"' + size + '-' + mtimeMs + '"';
          res.setHeader('ETag', tag);
          if (req.headers['if-none-match'] === tag) return reply(304, '', mime);
          return reply(200, await readFile(pathOnDisk), mime);
        }
        const text = await readFile(pathOnDisk, 'utf8');
        return reply(200, text.replace('<html ', '<html data-storage="sqlite" '), mime);
      }
      if (path !== workspacePath) return reply(404, '{}');
      if (req.headers['x-workstation'] !== '1') return reply(403, '{}');
      if (req.method === 'GET') return reply(200, JSON.stringify(store.read()));
      if (!['PUT', 'PATCH'].includes(req.method) || req.headers['content-type'] !== 'application/json')
        return reply(405, '{}');
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 64 * 1024 * 1024) return reply(413, '{}');
        chunks.push(chunk);
      }
      const { state, revision, removed } = JSON.parse(Buffer.concat(chunks).toString());
      const patch = req.method === 'PATCH';
      if (patch && !Array.isArray(removed)) return reply(400, '{}');
      reply(200, JSON.stringify({ revision: store.write(state, revision, patch ? removed : null) }));
    } catch (error) {
      reply(error.status || (error instanceof SyntaxError ? 400 : 500), '{}');
    }
  });
  server.once('close', store.close);
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', ok);
  });
  return {
    url: 'http://127.0.0.1:' + server.address().port + '/',
    close: () => new Promise((ok) => server.close(ok)),
  };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = await start({ port: Number(process.env.TEACHER_PORT || defaultPort) });
  console.log('教师班主任工作台 · SQLite   ' + app.url + '   Ctrl+C 停止');
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    const browser = spawn('explorer.exe', [app.url], { windowsHide: true, stdio: 'ignore' });
    browser.on('error', () => console.log('请在浏览器打开上方地址。'));
    browser.unref();
  }
  process.on('SIGINT', () => app.close());
}
