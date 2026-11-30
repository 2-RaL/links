import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicRoot = new URL('./public/', import.meta.url);
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ttf': 'font/ttf'
};
const files = new Map();
async function loadDirectory(directory, prefix) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const route = prefix + entry.name;
    const location = new URL(encodeURIComponent(entry.name), directory);
    if (entry.isDirectory()) {
      await loadDirectory(new URL(location.href + '/'), route + '/');
    } else if (entry.isFile()) {
      const data = await readFile(fileURLToPath(location));
      const type = data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
        ? 'image/png' : mime[extname(entry.name)] || 'application/octet-stream';
      files.set(route, { data, type });
    }
  }
}
await loadDirectory(publicRoot, '/');
files.set('/', files.get('/index.html'));
files.set('/api/health', { type: 'application/json', data: Buffer.from('{"status":"ok"}') });

const server = createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const file = files.get(request.url.split('?')[0]);
  if (!file) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {
    'Content-Type': file.type,
    'Content-Length': file.data.length,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(request.method === 'HEAD' ? undefined : file.data);
});
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
  console.log('Liinks is listening on port', server.address().port);
});
