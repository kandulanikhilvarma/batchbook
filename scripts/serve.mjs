// Local preview with the same extensionless URLs as production.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
const port = Number(process.env.PORT) || 4173;

createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname)).replace(/^([.\\/])+/, '');
  for (const candidate of [path, `${path}.html`, join(path, 'index.html')]) {
    try {
      const body = await readFile(join('dist', candidate));
      response.writeHead(200, { 'content-type': `${TYPES[extname(candidate)] ?? 'application/octet-stream'}; charset=utf-8` });
      response.end(body);
      return;
    } catch {
      continue;
    }
  }
  response.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
  response.end(await readFile('dist/404.html'));
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
