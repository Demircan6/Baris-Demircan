const { nav } = require('../lib/render');

module.exports = ({ esc, layout, settings, cafeName, active, saved }) => {
  const body = `
<h1>⚙️ Ayarlar</h1>
${saved ? '<div class="card" style="background:#dcfce7;color:#166534;font-size:14px">✓ Kaydedildi</div>' : ''}
<div class="card">
  <form method="post" action="/admin/settings">
    <div class="grid grid-2">
      <div>
        <label class="small" style="font-weight:600">Kafe Adı</label>
        <input name="cafe_name" value="${esc(settings.cafe_name)}" style="width:100%;margin-top:4px" />
      </div>
      <div>
        <label class="small" style="font-weight:600">WhatsApp Numarası</label>
        <input name="whatsapp_number" value="${esc(settings.whatsapp_number)}" placeholder="905XXXXXXXXX" style="width:100%;margin-top:4px" />
      </div>
      <div>
        <label class="small" style="font-weight:600">Sadakat Hedefi (damga)</label>
        <input name="loyalty_target" type="number" min="1" value="${esc(settings.loyalty_target)}" style="width:100%;margin-top:4px" />
      </div>
      <div>
        <label class="small" style="font-weight:600">Sadakat Ödülü</label>
        <input name="loyalty_reward" value="${esc(settings.loyalty_reward)}" style="width:100%;margin-top:4px" />
      </div>
      <div>
        <label class="small" style="font-weight:600">Admin Şifresi</label>
        <input name="admin_password" type="password" value="${esc(settings.admin_password)}" style="width:100%;margin-top:4px" />
      </div>
    </div>
    <div style="margin-top:16px"><button class="btn btn-primary">Kaydet</button></div>
  </form>
</div>`;
  return layout({ title: 'Ayarlar', body, nav: nav(active, cafeName), cafeName });
};
