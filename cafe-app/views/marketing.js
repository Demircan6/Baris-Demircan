const { nav } = require('../lib/render');

module.exports = ({ esc, layout, customers, whatsappNumber, cafeName, active }) => {
  const rows = customers.length === 0
    ? `<tr><td colspan="6" style="text-align:center;padding:32px" class="muted">Henüz müşteri yok. Sipariş verirken telefon girenler burada listelenir.</td></tr>`
    : customers.map(c => `
<tr>
  <td class="mono">${esc(c.phone)}</td>
  <td>${c.stamps}</td>
  <td>${c.rewards_redeemed}</td>
  <td class="small muted">${new Date(c.last_visit * 1000).toLocaleDateString('tr-TR')}</td>
  <td><button onclick="addStamp('${esc(c.phone)}')" class="btn btn-sm btn-primary">+1 Damga</button></td>
  <td><button onclick="sendWA('${esc(c.phone)}')" class="btn btn-sm btn-success">💬 Gönder</button></td>
</tr>`).join('');

  const body = `
<h1>💬 Müşteriler & WhatsApp Pazarlama</h1>
<div class="card">
  <h2>📢 Kampanya Mesajı</h2>
  <textarea id="campaignText" rows="3" style="width:100%" placeholder="Örn: Hafta sonu tüm tatlılarda %20 indirim! 🍰"></textarea>
  <p class="small muted" style="margin:8px 0 0 0">Müşteri seçince WhatsApp'ta bu mesajla sohbet açılır.</p>
</div>
<div class="card" style="padding:0;overflow:hidden">
  <div style="padding:14px 16px;border-bottom:1px solid #f5f5f4"><h2 style="margin:0">Sadakat Üyeleri (${customers.length})</h2></div>
  <table>
    <thead><tr><th>Telefon</th><th>Damga</th><th>Ödül</th><th>Son Ziyaret</th><th>Damga</th><th>WhatsApp</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</div>
<script>
async function addStamp(phone) {
  const r = await fetch('/api/loyalty/stamp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone }) });
  const d = await r.json();
  if (d.rewardEarned) alert('🎉 Ödül kazandı: ' + d.reward + '!');
  location.reload();
}
function sendWA(phone) {
  const text = document.getElementById('campaignText').value.trim();
  if (!text) return alert('Önce kampanya mesajı yazın');
  const c = phone.replace(/\\D/g, '');
  const n = c.startsWith('90') ? c : '90' + c.replace(/^0/, '');
  window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(text), '_blank');
}
</script>`;
  return layout({ title: 'Müşteriler', body, nav: nav(active, cafeName), cafeName });
};
