const http = require('http');
const url = require('url');
const crypto = require('crypto');
const { EventEmitter } = require('events');

const { getState, save, nextId } = require('./lib/db');
const { render } = require('./lib/render');
const qr = require('./lib/qr');

const PORT = parseInt(process.env.PORT || '3000', 10);
const SESSION_COOKIE = 'kafe_sid';
const sessions = new Map();
const bus = new EventEmitter();
bus.setMaxListeners(0);

// ---------- helpers ----------
function parseCookies(req) {
  const out = {};
  const h = req.headers.cookie;
  if (!h) return out;
  for (const c of h.split(';')) {
    const [k, ...v] = c.trim().split('=');
    out[k] = decodeURIComponent(v.join('='));
  }
  return out;
}

function getSession(req) {
  const sid = parseCookies(req)[SESSION_COOKIE];
  if (!sid) return null;
  return sessions.get(sid) || null;
}

function createSession(res, data) {
  const sid = crypto.randomBytes(16).toString('hex');
  sessions.set(sid, data);
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`);
  return sid;
}

function destroySession(req, res) {
  const sid = parseCookies(req)[SESSION_COOKIE];
  if (sid) sessions.delete(sid);
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0`);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function parseBody(req) {
  const raw = await readBody(req);
  const ct = req.headers['content-type'] || '';
  if (ct.includes('application/json')) {
    try { return JSON.parse(raw || '{}'); } catch { return {}; }
  }
  if (ct.includes('application/x-www-form-urlencoded')) {
    const out = {};
    for (const pair of raw.split('&')) {
      if (!pair) continue;
      const [k, v = ''] = pair.split('=');
      out[decodeURIComponent(k.replace(/\+/g, ' '))] = decodeURIComponent(v.replace(/\+/g, ' '));
    }
    return out;
  }
  return raw;
}

function send(res, code, body, headers = {}) {
  res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  res.end(body);
}
function sendJSON(res, code, body) { send(res, code, JSON.stringify(body), { 'Content-Type': 'application/json; charset=utf-8' }); }
function redirect(res, to) { res.writeHead(302, { Location: to }); res.end(); }

function requireAuth(req, res) {
  if (!getSession(req)) { redirect(res, '/admin/login'); return false; }
  return true;
}

// ---------- routes ----------
const routes = [];
function route(method, pattern, handler) {
  routes.push({ method, pattern, handler, keys: extractKeys(pattern) });
}
function extractKeys(pattern) {
  const keys = [];
  pattern.replace(/:([a-zA-Z_]+)/g, (_, k) => { keys.push(k); return ''; });
  return keys;
}
function matchRoute(method, pathname) {
  for (const r of routes) {
    if (r.method !== method) continue;
    const re = new RegExp('^' + r.pattern.replace(/:[a-zA-Z_]+/g, '([^/]+)') + '$');
    const m = pathname.match(re);
    if (m) {
      const params = {};
      r.keys.forEach((k, i) => params[k] = decodeURIComponent(m[i + 1]));
      return { handler: r.handler, params };
    }
  }
  return null;
}

// === Customer menu ===
route('GET', '/m/:tableNo', async (req, res, params) => {
  const s = getState();
  const cats = [...s.categories].sort((a, b) => (a.sort_order - b.sort_order) || (a.id - b.id));
  const grouped = cats.map(c => ({
    ...c,
    products: s.products.filter(p => p.active && p.category_id === c.id)
  }));
  send(res, 200, render('menu', {
    cafeName: s.settings.cafe_name,
    tableNo: params.tableNo,
    categories: grouped,
    loyaltyTarget: s.settings.loyalty_target,
    loyaltyReward: s.settings.loyalty_reward
  }));
});

route('POST', '/api/orders', async (req, res) => {
  const body = await parseBody(req);
  const { tableNo, items, phone, note } = body || {};
  if (!tableNo || !Array.isArray(items) || items.length === 0) return sendJSON(res, 400, { error: 'Geçersiz sipariş' });

  const s = getState();
  let total = 0;
  const validated = [];

  for (const it of items) {
    const p = s.products.find(p => p.id === Number(it.productId) && p.active);
    if (!p) return sendJSON(res, 400, { error: `Ürün bulunamadı: ${it.productId}` });
    const qty = Math.max(1, parseInt(it.qty, 10) || 1);
    validated.push({ product: p, qty });
    total += p.price * qty;
  }

  // stock check
  const required = new Map();
  for (const { product, qty } of validated) {
    const links = s.product_ingredients.filter(pi => pi.product_id === product.id);
    for (const link of links) {
      required.set(link.ingredient_id, (required.get(link.ingredient_id) || 0) + link.qty * qty);
    }
  }
  for (const [ingId, need] of required) {
    const ing = s.ingredients.find(i => i.id === ingId);
    if (!ing || ing.stock < need) {
      return sendJSON(res, 409, { error: `Stok yetersiz: ${ing ? ing.name : '?'} (gerekli ${need}, mevcut ${ing ? ing.stock : 0})` });
    }
  }

  // commit
  const orderId = nextId('order');
  const order = {
    id: orderId,
    table_no: String(tableNo),
    status: 'new',
    total,
    customer_phone: phone || null,
    note: note || '',
    created_at: Math.floor(Date.now() / 1000)
  };
  s.orders.push(order);
  for (const { product, qty } of validated) {
    s.order_items.push({
      id: nextId('order_item'),
      order_id: orderId,
      product_id: product.id,
      product_name: product.name,
      qty,
      price: product.price
    });
  }
  for (const [ingId, need] of required) {
    const ing = s.ingredients.find(i => i.id === ingId);
    ing.stock -= need;
  }
  save();
  bus.emit('order', { id: orderId, tableNo: order.table_no, total });
  sendJSON(res, 200, { ok: true, orderId, total });
});

route('GET', '/api/loyalty/:phone', (req, res, params) => {
  const phone = String(params.phone).replace(/\D/g, '');
  const s = getState();
  const row = s.loyalty[phone];
  sendJSON(res, 200, {
    phone,
    stamps: row ? row.stamps : 0,
    rewardsRedeemed: row ? row.rewards_redeemed : 0,
    target: parseInt(s.settings.loyalty_target, 10),
    reward: s.settings.loyalty_reward
  });
});

route('POST', '/api/loyalty/stamp', async (req, res) => {
  const { phone: rawPhone } = await parseBody(req);
  const phone = String(rawPhone || '').replace(/\D/g, '');
  if (phone.length < 10) return sendJSON(res, 400, { error: 'Geçersiz telefon' });
  const s = getState();
  const target = parseInt(s.settings.loyalty_target, 10);
  const now = Math.floor(Date.now() / 1000);
  let entry = s.loyalty[phone];
  let rewardEarned = false;
  if (!entry) entry = s.loyalty[phone] = { phone, stamps: 0, rewards_redeemed: 0, last_visit: now };
  entry.stamps += 1;
  entry.last_visit = now;
  if (entry.stamps >= target) { entry.stamps = 0; entry.rewards_redeemed += 1; rewardEarned = true; }
  save();
  sendJSON(res, 200, { phone, stamps: entry.stamps, rewardsRedeemed: entry.rewards_redeemed, target, rewardEarned, reward: s.settings.loyalty_reward });
});

// === Admin auth ===
route('GET', '/admin/login', (req, res) => {
  send(res, 200, render('login', { error: null }));
});

route('POST', '/admin/login', async (req, res) => {
  const body = await parseBody(req);
  const s = getState();
  const expected = process.env.ADMIN_PASSWORD || s.settings.admin_password || 'kafe123';
  if (body.password === expected) {
    createSession(res, { admin: true, at: Date.now() });
    return redirect(res, '/admin/orders');
  }
  send(res, 200, render('login', { error: 'Hatalı şifre' }));
});

route('POST', '/admin/logout', (req, res) => {
  destroySession(req, res);
  redirect(res, '/admin/login');
});

route('GET', '/admin', (req, res) => {
  if (!requireAuth(req, res)) return;
  redirect(res, '/admin/orders');
});

// === Kitchen orders ===
route('GET', '/admin/orders', (req, res) => {
  if (!requireAuth(req, res)) return;
  const s = getState();
  const orders = s.orders
    .filter(o => o.status === 'new' || o.status === 'preparing')
    .sort((a, b) => a.created_at - b.created_at)
    .map(o => ({ ...o, items: s.order_items.filter(it => it.order_id === o.id) }));
  send(res, 200, render('orders', { orders, cafeName: s.settings.cafe_name, active: 'orders' }));
});

route('GET', '/admin/orders/stream', (req, res) => {
  if (!getSession(req)) { res.writeHead(401); res.end(); return; }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.write(': connected\n\n');
  const onOrder = (data) => res.write(`event: order\ndata: ${JSON.stringify(data)}\n\n`);
  bus.on('order', onOrder);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(heartbeat); bus.off('order', onOrder); });
});

route('POST', '/admin/orders/:id/status', async (req, res, params) => {
  if (!requireAuth(req, res)) return;
  const body = await parseBody(req);
  const id = parseInt(params.id, 10);
  const status = String(body.status || '');
  if (!['preparing', 'served', 'cancelled'].includes(status)) return sendJSON(res, 400, { error: 'Geçersiz' });
  const s = getState();
  const order = s.orders.find(o => o.id === id);
  if (!order) return sendJSON(res, 404, { error: 'Bulunamadı' });
  order.status = status;
  save();
  bus.emit('order', { id, status });
  sendJSON(res, 200, { ok: true });
});

// === Products ===
route('GET', '/admin/products', (req, res) => {
  if (!requireAuth(req, res)) return;
  const s = getState();
  const cats = [...s.categories].sort((a, b) => a.sort_order - b.sort_order);
  const products = [...s.products].sort((a, b) => {
    const ca = cats.findIndex(c => c.id === a.category_id);
    const cb = cats.findIndex(c => c.id === b.category_id);
    return (ca - cb) || (a.id - b.id);
  }).map(p => ({ ...p, category_name: (cats.find(c => c.id === p.category_id) || {}).name }));
  send(res, 200, render('products', { products, categories: cats, cafeName: s.settings.cafe_name, active: 'products' }));
});

route('POST', '/admin/products', async (req, res) => {
  if (!requireAuth(req, res)) return;
  const body = await parseBody(req);
  if (!body.name || !body.price) return send(res, 400, 'İsim ve fiyat gerekli');
  const s = getState();
  s.products.push({
    id: nextId('product'),
    name: body.name,
    description: body.description || '',
    price: parseFloat(body.price),
    category_id: body.category_id ? parseInt(body.category_id, 10) : null,
    emoji: body.emoji || '🍽️',
    active: true
  });
  save();
  redirect(res, '/admin/products');
});

route('POST', '/admin/products/:id/toggle', (req, res, params) => {
  if (!requireAuth(req, res)) return;
  const s = getState();
  const p = s.products.find(p => p.id === parseInt(params.id, 10));
  if (p) { p.active = !p.active; save(); }
  redirect(res, '/admin/products');
});

route('POST', '/admin/products/:id/delete', (req, res, params) => {
  if (!requireAuth(req, res)) return;
  const s = getState();
  const id = parseInt(params.id, 10);
  s.products = s.products.filter(p => p.id !== id);
  s.product_ingredients = s.product_ingredients.filter(pi => pi.product_id !== id);
  save();
  redirect(res, '/admin/products');
});

// === Stock ===
route('GET', '/admin/stock', (req, res) => {
  if (!requireAuth(req, res)) return;
  const s = getState();
  const ingredients = [...s.ingredients].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  send(res, 200, render('stock', { ingredients, cafeName: s.settings.cafe_name, active: 'stock' }));
});

route('POST', '/admin/stock', async (req, res) => {
  if (!requireAuth(req, res)) return;
  const body = await parseBody(req);
  const s = getState();
  let existing = s.ingredients.find(i => i.name === body.name);
  if (existing) {
    existing.unit = body.unit || existing.unit;
    existing.stock = parseFloat(body.stock) || 0;
    existing.low_threshold = parseFloat(body.low_threshold) || 0;
  } else {
    s.ingredients.push({
      id: nextId('ingredient'),
      name: body.name,
      unit: body.unit || 'adet',
      stock: parseFloat(body.stock) || 0,
      low_threshold: parseFloat(body.low_threshold) || 0
    });
  }
  save();
  redirect(res, '/admin/stock');
});

route('POST', '/admin/stock/:id/refill', async (req, res, params) => {
  if (!requireAuth(req, res)) return;
  const body = await parseBody(req);
  const s = getState();
  const ing = s.ingredients.find(i => i.id === parseInt(params.id, 10));
  if (ing) { ing.stock += parseFloat(body.amount) || 0; save(); }
  redirect(res, '/admin/stock');
});

// === Report ===
route('GET', '/admin/report', (req, res) => {
  if (!requireAuth(req, res)) return;
  const s = getState();
  const now = Math.floor(Date.now() / 1000);
  const todayStart = Math.floor(new Date().setHours(0, 0, 0, 0) / 1000);
  const day7 = now - 7 * 86400;
  const day1 = now - 86400;

  const valid = s.orders.filter(o => o.status !== 'cancelled');

  const today = valid.filter(o => o.created_at >= todayStart)
    .reduce((acc, o) => { acc.orders++; acc.revenue += o.total; return acc; }, { orders: 0, revenue: 0 });
  const last7 = valid.filter(o => o.created_at >= day7)
    .reduce((acc, o) => { acc.orders++; acc.revenue += o.total; return acc; }, { orders: 0, revenue: 0 });

  const recent24Orders = new Set(valid.filter(o => o.created_at >= day1).map(o => o.id));
  const productAgg = {};
  for (const it of s.order_items) {
    if (!recent24Orders.has(it.order_id)) continue;
    if (!productAgg[it.product_name]) productAgg[it.product_name] = { product_name: it.product_name, total_qty: 0, revenue: 0 };
    productAgg[it.product_name].total_qty += it.qty;
    productAgg[it.product_name].revenue += it.qty * it.price;
  }
  const topProducts = Object.values(productAgg).sort((a, b) => b.total_qty - a.total_qty).slice(0, 10);

  const hourAgg = {};
  for (const o of valid.filter(o => o.created_at >= day7)) {
    const h = new Date(o.created_at * 1000).getHours().toString().padStart(2, '0');
    hourAgg[h] = (hourAgg[h] || 0) + 1;
  }
  const busyHours = Object.entries(hourAgg).map(([hour, orders]) => ({ hour, orders })).sort((a, b) => a.hour.localeCompare(b.hour));

  const lowStock = s.ingredients.filter(i => i.stock <= i.low_threshold);
  const loyaltyTop = Object.values(s.loyalty).sort((a, b) => (b.rewards_redeemed - a.rewards_redeemed) || (b.stamps - a.stamps)).slice(0, 5);

  send(res, 200, render('report', { today, last7, topProducts, busyHours, lowStock, loyaltyTop, cafeName: s.settings.cafe_name, active: 'report' }));
});

// === Marketing ===
route('GET', '/admin/marketing', (req, res) => {
  if (!requireAuth(req, res)) return;
  const s = getState();
  const customers = Object.values(s.loyalty).sort((a, b) => b.last_visit - a.last_visit);
  send(res, 200, render('marketing', { customers, whatsappNumber: s.settings.whatsapp_number, cafeName: s.settings.cafe_name, active: 'marketing' }));
});

// === QR ===
route('GET', '/admin/qr', (req, res) => {
  if (!requireAuth(req, res)) return;
  const s = getState();
  const host = req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const base = `${proto}://${host}`;
  const tables = [];
  for (let i = 1; i <= 12; i++) {
    const link = `${base}/m/${i}`;
    tables.push({ no: i, url: link, svg: qr.toSVG(link, 5, 2) });
  }
  send(res, 200, render('qr', { tables, cafeName: s.settings.cafe_name, active: 'qr' }));
});

// === Settings ===
route('GET', '/admin/settings', (req, res) => {
  if (!requireAuth(req, res)) return;
  const s = getState();
  const parsed = url.parse(req.url, true);
  send(res, 200, render('settings', { settings: s.settings, cafeName: s.settings.cafe_name, active: 'settings', saved: !!parsed.query.saved }));
});

route('POST', '/admin/settings', async (req, res) => {
  if (!requireAuth(req, res)) return;
  const body = await parseBody(req);
  const s = getState();
  for (const [k, v] of Object.entries(body)) s.settings[k] = v;
  save();
  redirect(res, '/admin/settings?saved=1');
});

// === Root ===
route('GET', '/', (req, res) => redirect(res, '/admin'));

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  try {
    const parsed = url.parse(req.url, true);
    const m = matchRoute(req.method, parsed.pathname);
    if (!m) { send(res, 404, '<h1>404 — Sayfa bulunamadı</h1>'); return; }
    await m.handler(req, res, m.params);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, '<pre>' + (e.stack || e.message) + '</pre>');
  }
});

server.listen(PORT, () => {
  console.log(`☕ KafeAkıl çalışıyor: http://localhost:${PORT}`);
  console.log(`   Müşteri menüsü: http://localhost:${PORT}/m/1`);
  const s = getState();
  console.log(`   Admin paneli:   http://localhost:${PORT}/admin   (şifre: ${process.env.ADMIN_PASSWORD || s.settings.admin_password})`);
});
