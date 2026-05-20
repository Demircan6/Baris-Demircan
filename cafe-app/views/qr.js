const { nav } = require('../lib/render');

module.exports = ({ esc, layout, tables, cafeName, active }) => {
  const cards = tables.map(t => `
<div class="card qr-card" style="text-align:center">
  <div class="small muted">${esc(cafeName)}</div>
  <div style="font-size:24px;font-weight:700;margin:6px 0">Masa ${t.no}</div>
  <div style="display:flex;justify-content:center;margin:8px 0">${t.svg}</div>
  <div class="small muted mono" style="word-break:break-all">${esc(t.url)}</div>
</div>`).join('');

  const body = `
<div class="flex between center no-print">
  <h1>📱 Masa QR Kodları</h1>
  <button onclick="window.print()" class="btn btn-primary">🖨️ Yazdır</button>
</div>
<p class="muted small no-print">Her masaya bir QR yapıştırın. Müşteri telefonuyla okutunca menü açılır.</p>
<div class="grid grid-4">${cards}</div>`;
  return layout({ title: 'QR Kodlar', body, nav: nav(active, cafeName), cafeName });
};
