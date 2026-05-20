const { getState, save, nextId, persist } = require('./db');

const s = getState();
if (s.products.length > 0) {
  console.log('Veritabanı zaten dolu, seed atlandı.');
  process.exit(0);
}

const cats = [
  { name: 'Sıcak İçecekler', sort_order: 1 },
  { name: 'Soğuk İçecekler', sort_order: 2 },
  { name: 'Tatlılar', sort_order: 3 },
  { name: 'Atıştırmalık', sort_order: 4 }
];
const catIds = cats.map(c => {
  const id = nextId('category');
  s.categories.push({ id, ...c });
  return id;
});

const ings = [
  { name: 'Süt', unit: 'lt', stock: 10, low_threshold: 2 },
  { name: 'Espresso Çekirdeği', unit: 'gr', stock: 2000, low_threshold: 300 },
  { name: 'Vanilya Şurubu', unit: 'ml', stock: 1000, low_threshold: 200 },
  { name: 'Çay', unit: 'gr', stock: 500, low_threshold: 100 },
  { name: 'Çikolata Sosu', unit: 'ml', stock: 800, low_threshold: 150 }
];
const ingIds = ings.map(i => {
  const id = nextId('ingredient');
  s.ingredients.push({ id, ...i });
  return id;
});
const [iSut, iCekirdek, iSurup, iCay, iCikolata] = ingIds;

const products = [
  [0, 'Espresso', 'Yoğun aroma, tek shot', 55, '☕', [[iCekirdek, 9]]],
  [0, 'Americano', 'Espresso + sıcak su', 65, '☕', [[iCekirdek, 9]]],
  [0, 'Latte', 'Espresso + buharlı süt', 85, '🥛', [[iCekirdek, 9], [iSut, 0.18]]],
  [0, 'Cappuccino', 'Espresso + köpük', 85, '☕', [[iCekirdek, 9], [iSut, 0.15]]],
  [0, 'Mocha', 'Espresso + çikolata + süt', 95, '🍫', [[iCekirdek, 9], [iSut, 0.18], [iCikolata, 20]]],
  [0, 'Türk Kahvesi', 'Geleneksel, orta şekerli', 55, '☕', [[iCekirdek, 12]]],
  [0, 'Demleme Çay', 'İnce belli bardak', 25, '🫖', [[iCay, 3]]],
  [1, 'Ice Latte', 'Buzlu sütlü kahve', 95, '🧊', [[iCekirdek, 9], [iSut, 0.18]]],
  [1, 'Ice Americano', 'Buzlu Americano', 75, '🧊', [[iCekirdek, 9]]],
  [1, 'Limonata', 'Ev yapımı', 65, '🍋', []],
  [2, 'Cheesecake', 'New York usulü', 120, '🍰', []],
  [2, 'Brownie', 'Sıcak servis', 95, '🍫', [[iCikolata, 30]]],
  [2, 'Tiramisu', 'İtalyan klasiği', 130, '🍮', []],
  [3, 'Croissant', 'Tereyağlı', 60, '🥐', []],
  [3, 'Simit', 'Susam kaplı', 25, '🥯', []],
  [3, 'Tost', 'Kaşar peyniri', 75, '🥪', []]
];

for (const [catIdx, name, description, price, emoji, ings] of products) {
  const id = nextId('product');
  s.products.push({ id, category_id: catIds[catIdx], name, description, price, emoji, active: true });
  for (const [ingId, qty] of ings) s.product_ingredients.push({ product_id: id, ingredient_id: ingId, qty });
}

persist();
console.log(`✅ Seed tamamlandı: ${cats.length} kategori, ${products.length} ürün, ${ings.length} malzeme.`);
