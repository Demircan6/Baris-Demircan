module.exports = ({ esc, layout, cafeName, tableNo, categories, loyaltyTarget, loyaltyReward }) => {
  const sections = categories.filter(c => c.products.length > 0).map(cat => {
    const items = cat.products.map(p => `
      <div style="background:#fff;border-radius:12px;padding:12px;display:flex;align-items:center;gap:12px;margin-bottom:8px;box-shadow:0 1px 3px rgba(0,0,0,0.04)">
        <div style="font-size:32px">${esc(p.emoji)}</div>
        <div style="flex:1">
          <div style="font-weight:600">${esc(p.name)}</div>
          ${p.description ? `<div style="font-size:12px;color:#78716c">${esc(p.description)}</div>` : ''}
          <div style="color:#b45309;font-weight:700;margin-top:4px">${p.price} ₺</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <button onclick="changeQty(${p.id}, -1)" style="width:34px;height:34px;border-radius:50%;border:0;background:#f5f5f4;color:#44403c;font-weight:700;font-size:18px;cursor:pointer">−</button>
          <span id="qty-${p.id}" style="width:24px;text-align:center;font-weight:600">0</span>
          <button onclick="changeQty(${p.id}, 1, ${JSON.stringify(p.name)}, ${p.price})" style="width:34px;height:34px;border-radius:50%;border:0;background:#b45309;color:#fff;font-weight:700;font-size:18px;cursor:pointer">+</button>
        </div>
      </div>
    `).join('');
    return `<section style="margin-top:20px"><h2 style="font-size:17px;color:#44403c;margin:0 0 10px 0">${esc(cat.name)}</h2>${items}</section>`;
  }).join('');

  const body = `
<div style="background:linear-gradient(135deg,#92400e,#b45309);color:#fff;margin:0 -16px;padding:24px 16px">
  <div style="display:flex;justify-content:space-between;align-items:center">
    <div>
      <h1 style="font-size:22px;margin:0">☕ ${esc(cafeName)}</h1>
      <p style="color:#fde68a;margin:4px 0 0 0;font-size:14px">Masa ${esc(tableNo)} · Hoş geldiniz</p>
    </div>
    <button onclick="document.getElementById('loyaltyDialog').showModal()" style="background:rgba(255,255,255,0.2);border:0;color:#fff;padding:8px 14px;border-radius:8px;cursor:pointer;font-size:14px">⭐ Sadakat</button>
  </div>
</div>
${sections}

<div id="cartBar" style="position:fixed;bottom:0;left:0;right:0;background:#fff;border-top:1px solid #e7e5e4;padding:14px 16px;transform:translateY(100%);transition:transform 0.2s;box-shadow:0 -4px 12px rgba(0,0,0,0.1)">
  <div style="max-width:1100px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px">
    <div>
      <div style="font-size:12px;color:#78716c"><span id="cartCount">0</span> ürün</div>
      <div style="font-size:20px;font-weight:700"><span id="cartTotal">0</span> ₺</div>
    </div>
    <button onclick="openCheckout()" style="flex:1;background:#b45309;color:#fff;border:0;padding:12px;border-radius:10px;font-weight:600;font-size:15px;cursor:pointer">Sipariş Ver</button>
  </div>
</div>

<dialog id="loyaltyDialog">
  <h3 style="margin:0 0 8px 0">⭐ Sadakat Kartı</h3>
  <p style="color:#78716c;font-size:14px;margin:0 0 12px 0">${loyaltyTarget} damga = ${esc(loyaltyReward)}</p>
  <input id="loyaltyPhone" type="tel" placeholder="Telefon (05XX...)" style="width:100%;margin-bottom:12px" />
  <div id="loyaltyResult"></div>
  <div style="display:flex;gap:8px;margin-top:16px">
    <button onclick="checkLoyalty()" class="btn btn-primary" style="flex:1">Göster</button>
    <button onclick="document.getElementById('loyaltyDialog').close()" class="btn btn-secondary">Kapat</button>
  </div>
</dialog>

<dialog id="checkoutDialog">
  <h3 style="margin:0 0 12px 0">Siparişi Tamamla</h3>
  <p style="font-size:14px;color:#78716c;margin:0 0 12px 0">Telefonunuzu girerseniz sadakat damgası eklenir.</p>
  <input id="orderPhone" type="tel" placeholder="Telefon (isteğe bağlı)" style="width:100%;margin-bottom:10px" />
  <textarea id="orderNote" rows="2" placeholder="Not (örn: az şekerli)" style="width:100%;margin-bottom:12px"></textarea>
  <div style="display:flex;gap:8px">
    <button onclick="submitOrder()" class="btn btn-primary" style="flex:1">Onayla</button>
    <button onclick="document.getElementById('checkoutDialog').close()" class="btn btn-secondary">İptal</button>
  </div>
</dialog>

<dialog id="successDialog" style="text-align:center">
  <div style="font-size:48px;margin-bottom:8px">✅</div>
  <h3 style="margin:0 0 8px 0">Siparişiniz alındı!</h3>
  <p style="color:#78716c;margin:0">Mutfağa iletildi.</p>
  <p id="successDetail" style="font-size:13px;color:#78716c;margin:8px 0 0 0"></p>
  <button onclick="document.getElementById('successDialog').close(); location.reload();" class="btn btn-primary" style="margin-top:16px">Tamam</button>
</dialog>

<script>
const cart = {};
const products = {};
const tableNo = ${JSON.stringify(tableNo)};

function changeQty(id, delta, name, price) {
  if (name && !products[id]) products[id] = { name, price };
  cart[id] = Math.max(0, (cart[id] || 0) + delta);
  if (cart[id] === 0) delete cart[id];
  document.getElementById('qty-' + id).textContent = cart[id] || 0;
  let count = 0, total = 0;
  for (const i in cart) { count += cart[i]; total += cart[i] * products[i].price; }
  document.getElementById('cartCount').textContent = count;
  document.getElementById('cartTotal').textContent = total.toFixed(0);
  document.getElementById('cartBar').style.transform = count > 0 ? 'translateY(0)' : 'translateY(100%)';
}

function openCheckout() {
  if (Object.keys(cart).length === 0) return;
  document.getElementById('checkoutDialog').showModal();
}

async function submitOrder() {
  const items = Object.entries(cart).map(([id, qty]) => ({ productId: parseInt(id), qty }));
  const phone = document.getElementById('orderPhone').value.replace(/\\D/g, '');
  const note = document.getElementById('orderNote').value.trim();
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tableNo, items, phone, note })
  });
  const data = await res.json();
  if (!res.ok) return alert(data.error || 'Hata');
  if (phone.length >= 10) {
    await fetch('/api/loyalty/stamp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    });
  }
  document.getElementById('checkoutDialog').close();
  document.getElementById('successDetail').textContent = 'Sipariş #' + data.orderId + ' · ' + data.total.toFixed(0) + ' ₺';
  document.getElementById('successDialog').showModal();
}

async function checkLoyalty() {
  const phone = document.getElementById('loyaltyPhone').value.replace(/\\D/g, '');
  if (phone.length < 10) return alert('Geçerli bir telefon girin');
  const res = await fetch('/api/loyalty/' + phone);
  const d = await res.json();
  let html = '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:12px 0">';
  for (let i = 0; i < d.target; i++) {
    const filled = i < d.stamps;
    html += '<div style="width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px ' + (filled ? 'solid #92400e' : 'dashed #d6d3d1') + ';background:' + (filled ? '#92400e' : '#fff') + ';color:' + (filled ? '#fff' : '#d6d3d1') + '">' + (filled ? '☕' : (i + 1)) + '</div>';
  }
  html += '</div><p style="font-size:13px;color:#78716c">' + d.stamps + '/' + d.target + ' damga · ' + d.rewardsRedeemed + ' ödül kazandınız</p>';
  document.getElementById('loyaltyResult').innerHTML = html;
}
</script>`;

  return layout({ title: 'Masa ' + tableNo, body, cafeName });
};
