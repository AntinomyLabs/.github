// node render.mjs SITE BROWSER FRAMES [QUERY]: draws the pictures, as single frames in the folder FRAMES
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const [site, browser, frames, query = ''] = process.argv.slice(2);
const here = import.meta.dirname;
const { buildSync } = createRequire(join(resolve(site), 'package.json'))('esbuild');
const script = buildSync({ entryPoints: [join(here, 'page.ts')], bundle: true, write: false, format: 'esm', alias: { site: resolve(site) } }).outputFiles[0].text;
const font = {
  archivo: '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2',
  mono: 'geist/dist/fonts/geist-mono/GeistMono-Medium.woff2',
  pixel: 'geist/dist/fonts/geist-pixel/GeistPixel-Square.woff2',
};
const html = `<!doctype html><style>
@font-face { font-family: Archivo; src: url(/font/archivo); font-weight: 100 900; font-stretch: 62% 125%; }
@font-face { font-family: GeistMono; src: url(/font/mono); font-weight: 500; }
@font-face { font-family: GeistPixel; src: url(/font/pixel); }
</style><script type="module" src="/page.js"></script>`;

const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (req.method === 'POST') {
    const parts = [];
    req.on('data', (d) => parts.push(d)).on('end', () => {
      const body = Buffer.concat(parts);
      res.end();
      if (path === '/done') return done(body.toString());
      const file = join(frames, path.slice('/frame/'.length) + '.png');
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, body);
    });
  } else if (path.startsWith('/font/')) res.end(readFileSync(join(site, 'node_modules', font[path.slice(6)])));
  else if (path === '/page.js') res.writeHead(200, { 'content-type': 'text/javascript' }).end(script);
  else res.writeHead(200, { 'content-type': 'text/html' }).end(html);
});
let chrome;
function done(text) {
  console.log(text);
  chrome.kill();
  server.close();
  server.closeAllConnections();
  process.exitCode = text === 'ok' ? 0 : 1;
}
server.listen(0, '127.0.0.1', () => {
  chrome = spawn(browser, ['--use-angle=metal', '--enable-gpu', '--hide-scrollbars', '--no-first-run', '--remote-debugging-port=0', `http://127.0.0.1:${server.address().port}/?${query}`], { stdio: 'ignore' });
});
