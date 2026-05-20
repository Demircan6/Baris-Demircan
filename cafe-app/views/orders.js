const { nav } = require('../lib/render');

module.exports = ({ esc, layout, orders, cafeName, active }) => {
  const cards = orders.length === 0
    ? `<div class="card" style="text-align:center;padding:48px;color:#a8a29e"><div style="font-size:48px">😴</div>Şu an aktif sipariş yok</div>`
    : orders.map(o => {
        const itemsHtml = o.items.map(it =>
          `<li style="display:flex;justify-content:space-between;padding:3px 0"><span><strong>${it.qty}×</strong> ${esc(it.product_name)}</span><span class="muted">${(it.qty * it.price).toFixed(0)} ₺</span></li>`
        ).join('');
        const time = new Date(o.created_at * 1000).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        const statusLabel = o.status === 'new' ? 'YENİ' : 'HAZIRLANIYOR';
        const borderColor = o.status === 'new' ? '#f59e0b' : '#3b82f6';
        const badgeClass = o.status === 'new' ? 'badge-warn' : 'badge-info';
        return `
<div class="card" style="border-left:4px solid ${borderColor}" data-id="${o.id}">
  <div class="flex between" style="margin-bottom:10px">
    <div>
      <div style="font-weight:700;font-size:17px">Masa ${esc(o.table_no)}</div>
      <div class="small muted">#${o.id} · ${time}</div>
    </div>
    <span class="badge ${badgeClass}">${statusLabel}</span>
  </div>
  ${o.note ? `<div style="background:#fef3c7;padding:6px 10px;border-radius:6px;font-size:13px;margin-bottom:8px">📝 ${esc(o.note)}</div>` : ''}
  <ul style="list-style:none;padding:0;margin:0 0 10px 0;font-size:14px">${itemsHtml}</ul>
  <div class="flex between center" style="padding-top:10px;border-top:1px solid #f5f5f4">
    <div style="font-weight:700;color:#b45309">${o.total.toFixed(0)} ₺</div>
    <div class="flex gap">
      ${o.status === 'new' ? `<button onclick="setStatus(${o.id},'preparing')" class="btn btn-sm btn-blue">Başla</button>` : ''}
      <button onclick="setStatus(${o.id},'served')" class="btn btn-sm btn-success">✓ Servis</button>
      <button onclick="setStatus(${o.id},'cancelled')" class="btn btn-sm btn-secondary">İptal</button>
    </div>
  </div>
</div>`;
      }).join('');

  const body = `
<div class="flex between center">
  <h1>🍳 Aktif Siparişler</h1>
  <div class="small muted flex center gap"><span style="width:8px;height:8px;background:#22c55e;border-radius:50%"></span>Canlı bağlantı</div>
</div>
<div class="grid grid-3" id="ordersGrid">${cards}</div>

<script>
async function setStatus(id, status) {
  const res = await fetch('/admin/orders/' + id + '/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  });
  if (res.ok) location.reload();
}
const es = new EventSource('/admin/orders/stream');
es.addEventListener('order', (e) => {
  const data = JSON.parse(e.data);
  if (data.tableNo) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = '🔔 Yeni sipariş: Masa ' + data.tableNo + ' · ' + data.total.toFixed(0) + ' ₺';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3000);
    setTimeout(() => location.reload(), 700);
  } else {
    setTimeout(() => location.reload(), 300);
  }
});
</script>`;

  return layout({ title: 'Mutfak', body, nav: nav(active, cafeName), cafeName });
};
