const { nav } = require('../lib/render');

module.exports = ({ esc, layout, today, last7, topProducts, busyHours, lowStock, loyaltyTop, cafeName, active }) => {
  const topHtml = topProducts.length === 0
    ? '<p class="muted small">Henüz veri yok</p>'
    : '<ul style="list-style:none;padding:0;margin:0">' + topProducts.map((p, i) => `
        <li class="flex between" style="padding:8px 0;border-bottom:1px solid #f5f5f4">
          <div><span class="muted small" style="margin-right:8px">#${i + 1}</span><strong>${esc(p.product_name)}</strong></div>
          <div class="right"><div style="font-weight:600">${p.total_qty} adet</div><div class="small muted">${p.revenue.toFixed(0)} ₺</div></div>
        </li>`).join('') + '</ul>';

  const maxH = busyHours.length ? Math.max(...busyHours.map(h => h.orders), 1) : 1;
  const hoursHtml = busyHours.length === 0
    ? '<p class="muted small">Henüz veri yok</p>'
    : busyHours.map(h => `
        <div class="flex center gap" style="font-size:13px;margin-bottom:6px">
          <span style="width:44px;color:#78716c">${h.hour}:00</span>
          <div style="flex:1;background:#f5f5f4;border-radius:4px;height:18px"><div style="background:#f59e0b;height:18px;border-radius:4px;width:${(h.orders / maxH * 100).toFixed(0)}%"></div></div>
          <span style="width:36px;text-align:right;font-weight:600">${h.orders}</span>
        </div>`).join('');

  const lowHtml = lowStock.length === 0
    ? '<p style="color:#16a34a;font-size:14px;margin:0">✓ Tüm stoklar yeterli</p>'
    : '<ul style="list-style:none;padding:0;margin:0">' + lowStock.map(i => `
        <li class="flex between" style="padding:6px 0;border-bottom:1px solid #f5f5f4;font-size:14px">
          <strong>${esc(i.name)}</strong>
          <span style="color:#dc2626">${i.stock.toFixed(1)} ${esc(i.unit)} kaldı</span>
        </li>`).join('') + '</ul>';

  const loyalHtml = loyaltyTop.length === 0
    ? '<p class="muted small">Henüz sadakat kaydı yok</p>'
    : '<ul style="list-style:none;padding:0;margin:0">' + loyaltyTop.map(c => `
        <li class="flex between" style="padding:6px 0;border-bottom:1px solid #f5f5f4;font-size:14px">
          <span class="mono">${esc(c.phone.slice(0,4) + '****' + c.phone.slice(-2))}</span>
          <span>${c.rewards_redeemed} ödül · ${c.stamps} damga</span>
        </li>`).join('') + '</ul>';

  const body = `
<h1>📊 Rapor</h1>
<div class="grid grid-4" style="margin-bottom:20px">
  <div class="stat-card"><div class="stat-label">Bugün Sipariş</div><div class="stat-value" style="color:#b45309">${today.orders}</div></div>
  <div class="stat-card"><div class="stat-label">Bugün Ciro</div><div class="stat-value" style="color:#16a34a">${today.revenue.toFixed(0)} ₺</div></div>
  <div class="stat-card"><div class="stat-label">7 Gün Sipariş</div><div class="stat-value" style="color:#2563eb">${last7.orders}</div></div>
  <div class="stat-card"><div class="stat-label">7 Gün Ciro</div><div class="stat-value" style="color:#7c3aed">${last7.revenue.toFixed(0)} ₺</div></div>
</div>
<div class="grid grid-2">
  <div class="card"><h2>🏆 En Çok Satanlar (24 saat)</h2>${topHtml}</div>
  <div class="card"><h2>⏰ Yoğun Saatler (7 gün)</h2>${hoursHtml}</div>
  <div class="card"><h2>⚠️ Azalan Stok</h2>${lowHtml}</div>
  <div class="card"><h2>⭐ En Sadık Müşteriler</h2>${loyalHtml}</div>
</div>`;

  return layout({ title: 'Rapor', body, nav: nav(active, cafeName), cafeName });
};
