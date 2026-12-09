import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.join(__dirname, 'dist');
const htmlPath = path.join(distDir, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf-8');

// Удаляем внешний YaGames SDK для полностью автономного offline standalone режима,
// чтобы при открытии file:/// без интернета или вне iframe не вызывался postToParent()
html = html.replace(/<script[^>]*src="https:\/\/yandex\.ru\/games\/sdk\/v2"[^>]*><\/script>/gi, '<!-- Offline Standalone Mode: YaGames SDK Mock Active -->');

// Находим CSS и вставляем в <head>
const cssMatch = html.match(/<link rel="stylesheet"[^>]*href="\.\/assets\/([^"]+)"[^>]*>/);
if (cssMatch) {
  const cssFileName = cssMatch[1];
  const cssContent = fs.readFileSync(path.join(distDir, 'assets', cssFileName), 'utf-8');
  // Используем функцию в replace, чтобы символы $& и $1 не интерпретировались спец-шаблонами JS
  html = html.replace(cssMatch[0], () => `<style>\n${cssContent}\n</style>`);
}

// Находим JS: удаляем из <head> и вставляем перед </body>, чтобы весь DOM уже существовал!
const jsMatch = html.match(/<script type="module"[^>]*src="\.\/assets\/([^"]+)"[^>]*><\/script>/);
if (jsMatch) {
  const jsFileName = jsMatch[1];
  const jsContent = fs.readFileSync(path.join(distDir, 'assets', jsFileName), 'utf-8');
  html = html.replace(jsMatch[0], '');
  // Используем функцию в replace, чтобы символы $& и $1 не интерпретировались спец-шаблонами JS
  html = html.replace('</body>', () => `<script>\n${jsContent}\n</script>\n</body>`);
}

// 1. Автономный дистрибутив
const standalonePath = path.join(distDir, 'cosmo-merge-standalone.html');
fs.writeFileSync(standalonePath, html, 'utf-8');

// 2. QA-сборка для локальной проверки
let adminHtml = html.replace(/<title>.*?<\/title>/i, '<title>DropTop [QA]</title>');
adminHtml = adminHtml.replace('<script>', '<script>\nwindow.__DROPTOP_ADMIN__ = true;\n');

const adminStandalonePathDist = path.join(distDir, 'cosmo-merge-standalone-admin.html');
fs.writeFileSync(adminStandalonePathDist, adminHtml, 'utf-8');
