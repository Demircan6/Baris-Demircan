# ☕ KafeAkıl

Kafeler için tek tıkla çalışan **QR menü + masadan sipariş + stok + sadakat + rapor + WhatsApp pazarlama** sistemi.

**Sıfır bağımlılık:** Sadece Node.js 18+ gerekir, hiçbir `npm install` yapmaya gerek yok.

## Özellikler

- 📱 **QR Menü** – Her masaya QR yapıştır, müşteri telefonuyla okur, menüyü görür
- 🛒 **Masadan Sipariş** – Müşteri kendi sepetini oluşturur, "Sipariş Ver" der
- 🍳 **Mutfak Ekranı** – Siparişler canlı (Server-Sent Events) düşer, ses + toast bildirim
- 📦 **Stok Takibi** – Her sipariş malzeme stokunu otomatik düşer, azalınca uyarır
- ⭐ **Sadakat Kartı** – Telefon bazlı, "10 damga = 1 bedava" sistemi (özelleştirilebilir)
- 📊 **Günlük Rapor** – Ciro, en çok satanlar, yoğun saatler, azalan stok, sadık müşteriler
- 💬 **WhatsApp Pazarlama** – Müşterilere kampanya mesajı (wa.me link ile)
- 🖨️ **QR Yazdırma** – Tüm masaların QR'larını tek tıkla yazdır (sunucuda SVG QR üretir)
- ⚙️ **Ayarlar** – Kafe adı, şifre, sadakat hedefi/ödülü vs.

## Kurulum

```bash
cd cafe-app
node lib/seed.js      # örnek menü + malzemeler
node server.js        # http://localhost:3000
```

Veya:
```bash
npm run seed
npm start
```

## URL'ler

| URL | Açıklama |
|---|---|
| `http://localhost:3000/m/1` | Masa 1 menüsü (müşteri tarafı) |
| `http://localhost:3000/admin` | Yönetim paneli — şifre: `kafe123` |
| `http://localhost:3000/admin/qr` | Tüm masaların yazdırılabilir QR'ları |

## Ortam Değişkenleri

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `PORT` | `3000` | Sunucu portu |
| `ADMIN_PASSWORD` | `kafe123` | Admin şifresi (env > ayar > varsayılan) |

## Mimari

- **Backend:** Node.js stdlib (`http`, `crypto`, `events`) — Express yok
- **DB:** `data/db.json` (atomic write ile) — kurulum gerektirmez, taşınabilir
- **Frontend:** Sunucu tarafı string template + inline CSS — build adımı yok
- **QR:** `lib/qr.js` — saf JS QR encoder (Reed-Solomon dahil), SVG çıktısı
- **Real-time:** Server-Sent Events (mutfak canlı sipariş ekranı için)

## Dosya Yapısı

```
cafe-app/
├── server.js              # HTTP server + router + tüm route'lar
├── lib/
│   ├── db.js              # JSON dosya depolama
│   ├── seed.js            # örnek veri
│   ├── qr.js              # QR encoder (saf JS)
│   └── render.js          # template helper + layout + nav
├── views/                 # her sayfa için bir JS modülü
│   ├── menu.js            # müşteri QR menüsü
│   ├── login.js
│   ├── orders.js          # mutfak canlı sipariş ekranı
│   ├── products.js
│   ├── stock.js
│   ├── report.js
│   ├── marketing.js
│   ├── qr.js              # QR kart yazdırma
│   └── settings.js
└── data/
    └── db.json            # tüm veri burada (gitignored)
```

## Sıfırlama

```bash
npm run reset    # data/db.json siler
npm run seed     # tekrar örnek veriyle doldurur
```
