const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DEFAULT = {
  settings: {
    cafe_name: 'KafeAkıl Demo',
    loyalty_target: 10,
    loyalty_reward: 'Bedava kahve',
    whatsapp_number: '905555555555',
    admin_password: 'kafe123'
  },
  categories: [],
  products: [],
  ingredients: [],
  product_ingredients: [],
  orders: [],
  order_items: [],
  loyalty: {},
  sequences: { product: 0, category: 0, ingredient: 0, order: 0, order_item: 0 }
};

let state = DEFAULT;
let saveTimer = null;
let dirty = false;

function load() {
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      state = { ...DEFAULT, ...raw, settings: { ...DEFAULT.settings, ...(raw.settings || {}) }, sequences: { ...DEFAULT.sequences, ...(raw.sequences || {}) } };
    } catch (e) {
      console.error('DB okunamadı, sıfırlanıyor:', e.message);
      state = JSON.parse(JSON.stringify(DEFAULT));
    }
  } else {
    state = JSON.parse(JSON.stringify(DEFAULT));
    persist();
  }
}

function persist() {
  fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(state, null, 2));
  fs.renameSync(DB_FILE + '.tmp', DB_FILE);
  dirty = false;
}

function save() {
  dirty = true;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (dirty) persist();
  }, 50);
}

function nextId(seq) {
  state.sequences[seq] = (state.sequences[seq] || 0) + 1;
  return state.sequences[seq];
}

function getState() { return state; }

load();

process.on('SIGINT', () => { if (dirty) persist(); process.exit(0); });
process.on('SIGTERM', () => { if (dirty) persist(); process.exit(0); });

module.exports = { getState, save, nextId, persist };
