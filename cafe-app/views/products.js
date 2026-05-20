const { nav } = require('../lib/render');

module.exports = ({ esc, layout, products, categories, cafeName, active }) => {
  const catOptions = categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  const rows = products.map(p => `
<tr>
  <td style="font-size:24px">${esc(p.emoji)}</td>
  <td>
    <div style="font-weight:600">${esc(p.name)}</div>
    ${p.description ? `<div class="small muted">${esc(p.description)}</div>` : ''}
  </td>
  <td class="muted">${esc(p.category_name || '—')}</td>
  <td style="font-weight:600">${p.price} ₺</td>
  <td>${p.active ? '<span class="badge badge-success">Aktif</span>' : '<span class="badge badge-muted">Pasif</span>'}</td>
  <td class="right">
    <form method="post" action="/admin/products/${p.id}/toggle" class="inline">
      <button class="btn btn-sm btn-secondary">${p.active ? 'Gizle' : 'Aktifleştir'}</button>
    </form>
    <form method="post" action="/admin/products/${p.id}/delete" class="inline" onsubmit="return confirm('Silinsin mi?')">
      <button class="btn btn-sm btn-danger">Sil</button>
    </form>
  </td>
</tr>`).join('');

  const body = `
<h1>🍽️ Ürün Yönetimi</h1>

<div class="card">
  <h2>Yeni Ürün Ekle</h2>
  <form method="post" action="/admin/products" style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr auto;gap:8px">
    <input name="name" placeholder="Ürün adı" required />
    <input name="price" type="number" step="0.01" placeholder="Fiyat ₺" required />
    <select name="category_id"><option value="">Kategori</option>${catOptions}</select>
    <input name="emoji" placeholder="☕" maxlength="2" style="text-align:center" />
    <button class="btn btn-primary">+ Ekle</button>
    <input name="description" placeholder="Açıklama (opsiyonel)" style="grid-column:1/-1" />
  </form>
</div>

<div class="card" style="padding:0;overflow:hidden">
  <table>
    <thead><tr><th></th><th>Ürün</th><th>Kategori</th><th>Fiyat</th><th>Durum</th><th></th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</div>`;

  return layout({ title: 'Ürünler', body, nav: nav(active, cafeName), cafeName });
};
