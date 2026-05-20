module.exports = ({ esc, layout, error }) => {
  const body = `
<div style="min-height:80vh;display:flex;align-items:center;justify-content:center">
  <form method="post" action="/admin/login" style="background:#fff;padding:32px;border-radius:16px;box-shadow:0 4px 20px rgba(0,0,0,0.08);width:100%;max-width:360px">
    <div style="text-align:center;margin-bottom:24px">
      <div style="font-size:48px">☕</div>
      <h1 style="margin:8px 0 4px 0;color:#92400e">KafeAkıl</h1>
      <p style="color:#78716c;font-size:14px;margin:0">Yönetim Paneli</p>
    </div>
    ${error ? `<div style="background:#fee2e2;color:#991b1b;padding:10px 14px;border-radius:8px;font-size:14px;margin-bottom:14px">${esc(error)}</div>` : ''}
    <label style="display:block;font-size:14px;font-weight:600;margin-bottom:4px">Şifre</label>
    <input type="password" name="password" autofocus style="width:100%;margin-bottom:16px" />
    <button class="btn btn-primary" style="width:100%;padding:10px">Giriş Yap</button>
    <p style="font-size:12px;color:#a8a29e;margin:16px 0 0 0;text-align:center">Varsayılan: <code>kafe123</code></p>
  </form>
</div>`;
  return layout({ title: 'Giriş', body, cafeName: 'KafeAkıl' });
};
