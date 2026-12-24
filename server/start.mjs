import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createHash, timingSafeEqual } from 'node:crypto';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerQuestion } from './tutor.mjs';

const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || '127.0.0.1';
const password = process.env.TUTOR_PASSWORD;
const loopback = (name) =>
  ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(name);
if (!loopback(host) && !password)
  throw new Error('Set TUTOR_PASSWORD before binding a public interface.');
const hash = (value) => createHash('sha256').update(value).digest();
const expected =
  password &&
  hash('Basic ' + Buffer.from('learner:' + password).toString('base64'));
const root = fileURLToPath(new URL('../dist/', import.meta.url));
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};
const starts = [];
function json(res, status, body) {
  if (res.destroyed) return;
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

http
  .createServer(async (req, res) => {
    try {
      if (!req.headers.host) return json(res, 400, { error: 'Missing host.' });
      const url = new URL(req.url, 'http://' + req.headers.host);
      if (!password && !loopback(url.hostname))
        return json(res, 403, { error: 'Use localhost for private study.' });
      if (
        expected &&
        !timingSafeEqual(expected, hash(req.headers.authorization || ''))
      ) {
        res.writeHead(401, {
          'WWW-Authenticate': 'Basic realm="Wait Why", charset="UTF-8"',
        });
        return res.end();
      }
      if (url.pathname === '/api/tutor') {
        if (req.method !== 'POST')
          return json(res, 405, { error: 'Send a question.' });
        const origin = req.headers.origin;
        if (
          !origin ||
          new URL(origin).host !== req.headers.host ||
          !req.headers['content-type']?.startsWith('application/json')
        ) {
          return json(res, 403, { error: 'Open the tutor to ask a question.' });
        }
        while (starts.length && starts[0] < Date.now() - 60000) starts.shift();
        if (starts.length >= 12)
          return json(res, 429, {
            error: 'Please wait a minute. Showing the saved explanation.',
          });
        let size = 0;
        const chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 32000)
            return json(res, 413, { error: 'Question too long.' });
          chunks.push(chunk);
        }
        let input;
        try {
          input = JSON.parse(Buffer.concat(chunks).toString());
        } catch {
          return json(res, 400, { error: 'Invalid question.' });
        }
        starts.push(Date.now());
        const controller = new AbortController();
        res.on('close', () => controller.abort());
        const result = await answerQuestion(input, {
          key: process.env.GROQ_API_KEY,
          model: process.env.GROQ_MODEL,
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(22000),
          ]),
        });
        return json(res, result.status, result.body);
      }
      if (!['GET', 'HEAD'].includes(req.method))
        return json(res, 405, { error: 'Unsupported method.' });
      const path = resolve(
        root,
        '.' +
          decodeURIComponent(
            url.pathname === '/' ? '/index.html' : url.pathname,
          ),
      );
      if (!path.startsWith(resolve(root) + sep))
        return json(res, 404, { error: 'Missing asset.' });
      const info = await stat(path);
      if (!info.isFile()) return json(res, 404, { error: 'Missing asset.' });
      res.writeHead(200, {
        'Content-Type': types[extname(path)] || 'application/octet-stream',
        'Content-Length': info.size,
        'X-Content-Type-Options': 'nosniff',
      });
      if (req.method === 'HEAD') return res.end();
      createReadStream(path)
        .on('error', () => res.destroy())
        .pipe(res);
    } catch {
      if (!res.headersSent)
        json(res, 404, {
          error: 'Resource unavailable. Build the app with npm run build.',
        });
    }
  })
  .listen(port, host, () =>
    console.log('Wait, Why? listening on ' + host + ':' + port),
  );
