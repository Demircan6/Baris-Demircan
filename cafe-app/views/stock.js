const { nav } = require('../lib/render');

module.exports = ({ esc, layout, ingredients, cafeName, active }) => {
  const rows = ingredients.map(i => {
    const low = i.stock <= i.low_threshold;
    const critical = i.stock <= i.low_threshold / 2;
    const badge = critical ? '<span class="badge badge-danger">🚨 KRİTİK</span>'
                : low ? '<span class="badge badge-warn">⚠️ Azaldı</span>'
                : '<span class="badge badge-success">✓ Yeterli</span>';
    return `
<tr>
  <td style="font-weight:600">${esc(i.name)}</td>
  <td>${i.stock.toFixed(1)} <span class="small muted">${esc(i.unit)}</span></td>
  <td class="muted">${i.low_threshold} ${esc(i.unit)}</td>
  <td>${badge}</td>
  <td>
    <form method="post" action="/admin/stock/${i.id}/refill" style="display:flex;gap:6px">
      <input name="amount" type="number" step="0.01" placeholder="Miktar" style="width:90px" />
      <button class="btn btn-sm btn-blue">+ Ekle</button>
    </form>
  </td>
</tr>`;
  }).join('');

  const body = `
<h1>📦 Stok Takibi</h1>
<div class="card">
  <h2>Malzeme Ekle / Güncelle</h2>
  <form method="post" action="/admin/stock" style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr auto;gap:8px">
    <input name="name" placeholder="Malzeme adı" required />
    <input name="unit" placeholder="Birim (lt, gr, adet)" />
    <input name="stock" type="number" step="0.01" placeholder="Stok" required />
    <input name="low_threshold" type="number" step="0.01" placeholder="Uyarı eşiği" />
    <button class="btn btn-primary">Kaydet</button>
  </form>
</div>
<div class="card" style="padding:0;overflow:hidden">
  <table>
    <thead><tr><th>Malzeme</th><th>Mevcut</th><th>Uyarı Eşiği</th><th>Durum</th><th>Yeni Stok</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="5" style="text-align:center;padding:32px" class="muted">Henüz malzeme yok</td></tr>`}</tbody>
  </table>
</div>`;
  return layout({ title: 'Stok', body, nav: nav(active, cafeName), cafeName });
};
