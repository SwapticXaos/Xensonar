const fs = require('fs');
const path = require('path');
const express = require('express');
const { buildHtml } = require('./tools/build.cjs');

const INDEX_PATH = path.join(__dirname, 'index.html');
if (!fs.existsSync(INDEX_PATH)) {
  buildHtml();
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

function resolvePublicOrigin(req) {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(configured)) {
    return configured;
  }
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const proto = rawProto === 'http' ? 'http' : 'https';
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (rawHost && /^[a-z0-9.-]+(?::\d+)?$/i.test(rawHost)) {
    return `${proto}://${rawHost}`;
  }
  return '';
}

app.get('/robots.txt', (req, res) => {
  const origin = resolvePublicOrigin(req);
  const lines = ['User-agent: *', 'Allow: /'];
  if (origin) {
    lines.push(`Sitemap: ${origin}/sitemap.xml`);
  }
  res.type('text/plain; charset=utf-8').send(`${lines.join('\n')}\n`);
});

app.get('/sitemap.xml', (req, res) => {
  const origin = resolvePublicOrigin(req) || 'https://xensonar.app';
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url>',
    `    <loc>${origin}/</loc>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>1.0</priority>',
    '  </url>',
    '</urlset>',
  ].join('\n');
  res.type('application/xml; charset=utf-8').send(`${xml}\n`);
});

app.get('/favicon.ico', (_req, res) => {
  res.sendFile(path.join(__dirname, 'favicon.ico'));
});

app.get('/scales/scales.zip', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public/scales/scales.zip'), (error) => {
    if (error && !res.headersSent) res.status(404).end();
  });
});

app.get(['/', '/index.html'], (_req, res) => {
  res.sendFile(INDEX_PATH);
});

const STATIC_ASSET_EXT_RE = /\.(?:js|mjs|cjs|css|map|wasm|png|jpe?g|gif|svg|ico|webp|woff2?|ttf|otf|json|xml|txt|wav|flac|ogg|mp3)$/i;

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }
  if (STATIC_ASSET_EXT_RE.test(req.path || '')) {
    return res.status(404).end();
  }
  res.sendFile(INDEX_PATH);
});

app.listen(PORT, HOST, () => {
  console.log(`XenSonar server running at http://${HOST}:${PORT}`);
});
