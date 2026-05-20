const fs = require('fs');
const path = require('path');

const VIEWS = path.join(__dirname, '..', 'views');
const cache = new Map();

function loadView(name) {
  if (cache.has(name) && process.env.NODE_ENV === 'production') return cache.get(name);
  const fn = require(path.join(VIEWS, name + '.js'));
  cache.set(name, fn);
  return fn;
}

function esc(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

function render(name, data = {}) {
  const fn = loadView(name);
  return fn({ ...data, esc, layout });
}

function layout({ title, body, nav = '', cafeName = 'KafeAkıl' }) {
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)} · ${esc(cafeName)}</title>
<style>
* { box-sizing: border-box; }
body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; background: #faf8f5; color: #1c1917; }
.container { max-width: 1100px; margin: 0 auto; padding: 0 16px; }
.card { background: #fff; border-radius: 12px; padding: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); margin-bottom: 12px; }
.btn { display: inline-block; padding: 8px 14px; border-radius: 8px; border: 0; font-weight: 600; cursor: pointer; font-size: 14px; }
.btn-primary { background: #b45309; color: #fff; }
.btn-primary:hover { background: #92400e; }
.btn-success { background: #16a34a; color: #fff; }
.btn-danger { background: #dc2626; color: #fff; }
.btn-secondary { background: #e7e5e4; color: #44403c; }
.btn-blue { background: #2563eb; color: #fff; }
.btn-sm { padding: 4px 10px; font-size: 12px; }
input, select, textarea { padding: 8px 10px; border: 1px solid #d6d3d1; border-radius: 8px; font-size: 14px; font-family: inherit; }
input:focus, select:focus, textarea:focus { outline: 2px solid #b45309; outline-offset: -1px; border-color: transparent; }
table { width: 100%; border-collapse: collapse; font-size: 14px; }
th { background: #f5f5f4; text-align: left; padding: 10px 12px; font-weight: 600; color: #57534e; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; }
td { padding: 12px; border-top: 1px solid #f5f5f4; }
.badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
.badge-success { background: #dcfce7; color: #166534; }
.badge-warn { background: #fef3c7; color: #92400e; }
.badge-danger { background: #fee2e2; color: #991b1b; }
.badge-info { background: #dbeafe; color: #1e40af; }
.badge-muted { background: #e7e5e4; color: #57534e; }
h1 { font-size: 24px; margin: 16px 0; }
h2 { font-size: 17px; margin: 0 0 12px 0; }
.grid { display: grid; gap: 12px; }
.grid-2 { grid-template-columns: repeat(2, 1fr); }
.grid-3 { grid-template-columns: repeat(3, 1fr); }
.grid-4 { grid-template-columns: repeat(4, 1fr); }
@media (max-width: 700px) { .grid-3, .grid-4 { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 500px) { .grid-2, .grid-3, .grid-4 { grid-template-columns: 1fr; } }
.nav { background: #fff; border-bottom: 1px solid #e7e5e4; padding: 12px 0; position: sticky; top: 0; z-index: 50; }
.nav .container { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.nav-brand { font-weight: 700; color: #b45309; font-size: 18px; margin-right: 16px; text-decoration: none; }
.nav a { color: #57534e; text-decoration: none; padding: 6px 12px; border-radius: 6px; font-size: 14px; font-weight: 500; }
.nav a:hover { background: #f5f5f4; }
.nav a.active { background: #fef3c7; color: #92400e; }
.nav-end { margin-left: auto; }
.stat-card { background: #fff; padding: 16px; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
.stat-label { font-size: 12px; color: #78716c; }
.stat-value { font-size: 28px; font-weight: 700; margin-top: 4px; }
.flex { display: flex; }
.between { justify-content: space-between; }
.center { align-items: center; }
.gap { gap: 8px; }
.gap-lg { gap: 16px; }
.muted { color: #78716c; }
.small { font-size: 12px; }
.right { text-align: right; }
.mono { font-family: ui-monospace, SFMono-Regular, monospace; }
form.inline { display: inline; }
.toast { position: fixed; top: 80px; right: 16px; background: #b45309; color: #fff; padding: 12px 20px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); z-index: 100; }
dialog { border: 0; border-radius: 16px; padding: 24px; max-width: 380px; width: calc(100% - 32px); box-shadow: 0 20px 50px rgba(0,0,0,0.2); }
dialog::backdrop { background: rgba(0,0,0,0.4); }
@media print { .nav, .no-print { display: none !important; } body { background: #fff; } .qr-card { break-inside: avoid; } }
</style>
</head>
<body>
${nav}
<main class="container" style="padding-bottom: 40px;">${body}</main>
</body>
</html>`;
}

function nav(active, cafeName) {
  const tabs = [
    ['orders', '/admin/orders', 'Mutfak'],
    ['products', '/admin/products', 'Ürünler'],
    ['stock', '/admin/stock', 'Stok'],
    ['report', '/admin/report', 'Rapor'],
    ['marketing', '/admin/marketing', 'Müşteriler'],
    ['qr', '/admin/qr', 'QR Kodlar'],
    ['settings', '/admin/settings', 'Ayarlar']
  ];
  const links = tabs.map(([k, h, l]) =>
    `<a href="${h}" class="${active === k ? 'active' : ''}">${esc(l)}</a>`
  ).join('');
  return `<nav class="nav"><div class="container">
    <a class="nav-brand" href="/admin/orders">☕ ${esc(cafeName)}</a>
    ${links}
    <form action="/admin/logout" method="post" class="nav-end"><button class="btn btn-sm btn-secondary">Çıkış</button></form>
  </div></nav>`;
}

module.exports = { render, esc, layout, nav };
