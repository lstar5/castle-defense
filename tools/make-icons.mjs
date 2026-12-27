#!/usr/bin/env node
// Renders the PWA icons (PNG) from src/icon.js using a headless Chrome.
// Usage: node tools/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launchChrome, sleep } from './cdp.mjs';
import { startServer } from './serve.mjs';

const OUT = fileURLToPath(new URL('../icons/', import.meta.url));
const ICONS = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, false],
  ['favicon-32.png', 32, false],
];

mkdirSync(OUT, { recursive: true });
const server = await startServer(0);
const chrome = await launchChrome();
try {
  await chrome.send('Page.enable');
  await chrome.send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/tools/icon.html` });
  for (let i = 0; i < 50; i++) {
    if (await chrome.eval('window.iconReady === true').catch(() => false)) break;
    await sleep(100);
  }
  for (const [name, size, maskable] of ICONS) {
    const url = await chrome.eval(`renderIcon(${size}, ${maskable})`);
    writeFileSync(OUT + name, Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote icons/' + name);
  }
  const shot = await chrome.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('/tmp/castlekeep-icons-preview.png', Buffer.from(shot.data, 'base64'));
} finally {
  await chrome.close();
  server.close();
}
