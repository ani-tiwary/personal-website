import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import handleCvcStats from '../api/cvcstats.mjs';

const root = resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript',
    '.mjs': 'text/javascript', '.css': 'text/css', '.pdf': 'application/pdf', '.png': 'image/png',
    '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.svg': 'image/svg+xml',
    '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
createServer(async (request, response) => {
    try {
        const url = new URL(request.url, 'http://localhost');
        let pathname = decodeURIComponent(url.pathname);
        if (pathname === '/a/') {
            response.writeHead(308, { Location: `/a${url.search}` });
            response.end(); return;
        }
        if (pathname === '/a') pathname = '/index.html';
        if (pathname === '/cvcstats') pathname = '/cvcstats/index.html';
        if (pathname === '/api/cvcstats') {
            const init = { method: request.method, headers: request.headers };
            if (request.method === 'POST') {
                init.body = request;
                init.duplex = 'half';
            }
            const result = await handleCvcStats(new Request(url, init));
            response.writeHead(result.status, Object.fromEntries(result.headers));
            response.end(Buffer.from(await result.arrayBuffer())); return;
        }
        const file = resolve(root, `.${pathname.endsWith('/') ? pathname + 'index.html' : pathname}`);
        if (!file.startsWith(root + sep)) {
            response.writeHead(403); response.end(); return;
        }
        const data = await readFile(file);
        response.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
        if (extname(file) === '.pdf') response.setHeader('Content-Disposition', 'inline');
        response.end(data);
    } catch {
        response.writeHead(404); response.end('Not found');
    }
}).listen(8000, '127.0.0.1', () => console.log('Local app: http://127.0.0.1:8000'));
