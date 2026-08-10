# 🗺️ Galactic Stack: Chaos Cargo — Üretim Yol Haritası

> Aetheris Games · iPad-merkezli mobil komuta + yapay zeka ajan ekibi

## Ekip & Sorumluluklar (yönetim kurulu onaylı)

| Rol | Sorumluluk | Prototipteki karşılığı |
|---|---|---|
| **Game Architect & Mechanic Lead** | Vinç salınım + kesim + combo kodları (Unity/C#) | `game.js` referans implementasyonu |
| **Art & VFX Director** | 2048×2048 transparent PNG kargo/vinç görselleri, VFX | `cargo.js` + `particles.js` prosedürel referans |
| **Juice & Audio Engineer** | Haptik + yükselen melodi + ekran hissi | `audio.js` + juice katmanı |
| **Monetization & Progression Specialist** | Skin, vinç yükseltme, ödüllü reklam | Yol haritası Faz 3 |
| **LiveOps & Retention Strategist** | Liderlik tablosu, günlük görevler | Yol haritası Faz 4 |

---

## Faz Planı

### ✅ Faz 0 — Dikey Dilim / Playable Prototype (TAMAMLANDI)
**Amaç:** Çekirdek döngünün eğlenceli olduğunu kanıtla ("fun-first").
- [x] Salınım + tap-bırak + jilet kesim
- [x] Perfect + combo + yükselen synth + kalkan/genişleme
- [x] 5 kargo türü (standart, canlı, sıvı, anti-graviti, patlayıcı)
- [x] Çevre: uzay rüzgarı + meteorlar
- [x] 4 atmosfer bölgesi (koloni yüzeyi → yörünge → derin uzay → olay ufku)
- [x] **Referans-güdümlü sanat "evden uzaya":** kule = büyüyen bina — ev katları → apartman → uzay pod'ları (yükseklikle değişen mimari), her katta pencere silüeti + balkon karakteri, teslim-oda→kat dönüşümü, **robotik pençe + tractor beam**, halkalı gezegen, uzay istasyonları, dok platformları
- [x] Juice: sarsıntı, flaş, parçacık, haptik, prosedürel ses
- [x] Çerçeveli sci-fi HUD (KARGO/KREDİ 🪐), **kredi ekonomisi** (localStorage)
- [x] Menü / HUD / oyun sonu + rekor (localStorage)
- [x] Responsive mobil web build
- **Çıktı:** `index.html` — tarayıcıda oynanır, tanıtım/playtest demosu.

### 🔜 Faz 1 — Fun Tuning & Soft Metrics (1–2 hafta)
**Amaç:** Dengeyi ve "game feel"i cilalamak.
- [ ] 20+ kişilik iç playtest, ısı haritası: nerede ölüyorlar?
- [ ] Perfect toleransı, salınım eğrisi, kaos olasılığı A/B ayarı
- [ ] "Onboarding": ilk 3 kat rehberli (rüzgar/özel kargo kapalı) — kısmen var
- [ ] "Near-miss" geri bildirimi güçlendir (kıl payı vurgusu)
- [ ] FTUE (ilk kullanıcı deneyimi) el/parmak animasyonu
- **KPI kapısı:** iç test "bir el daha" oranı, ortalama oturum ≥ 40 sn.

### 🔜 Faz 2 — Unity Portu & Üretim Sanatı (3–4 hafta)
**Amaç:** Mağaza kalitesinde build.
- [ ] Unity/C# port (web prototipi parametrik referans)
- [ ] Art & VFX Director: 2048² kargo skinleri, vinç, arka plan katmanları (Procreate/Vectornator)
- [ ] Shader-tabanlı neon glow, plazma kesim, kalkan aurası
- [ ] Ses tasarımı: adaptif müzik, tam SFX bankası
- [ ] iOS/Android build pipeline, cihaz matris testi
- **Çıktı:** Store-ready dikey dilim.

### 🔜 Faz 3 — Monetizasyon & Meta (2–3 hafta)
- [ ] Ödüllü reklam: "kalkanla devam et" / "×2 skor" / günlük ödül
- [ ] Kozmetik skin dükkanı (kargo kaplamaları, vinç varyantları)
- [ ] Reklamsız IAP + starter pack
- [ ] Yumuşak para birimi (kredi) + ilerleme
- [ ] Analitik SDK (retention, funnel, ARPDAU)
- **KPI kapısı:** D1 ≥ %40, reklam gösterim/oturum ≥ 2.

### 🔜 Faz 4 — LiveOps & Retention (sürekli)
- [ ] Liderlik tabloları (global + arkadaş)
- [ ] Günlük görevler + streak
- [ ] "Günün seed'i" yarışma modu (determinizm zaten hazır)
- [ ] Sezonluk temalar (bayram kargoları, boss "gümrük kontrolü")
- [ ] Push bildirim kampanyaları
- **KPI kapısı:** D7 ≥ %15, D30 ≥ %5.

### 🔜 Faz 5 — Soft Launch & Ölçekleme
- [ ] Soft launch (TR/CA/PH), CPI & LTV validasyonu
- [ ] Creative test (TikTok/UAC): "kaos kargo" anları öne
- [ ] Global launch + UA ölçekleme

---

## Risk Kaydı

| Risk | Etki | Azaltma |
|---|---|---|
| Çekirdek döngü yeterince "yapışkan" değil | Yüksek | Faz 1 KPI kapısı geçilmeden Unity'ye geçme |
| Telif/benzerlik algısı | Orta | Özgün tema/palet/isim + prosedürel görseller (yapıldı) |
| Reklam yoğunluğu retention'ı bozar | Orta | Ödüllü-öncelikli, interstitial frekans sınırı |
| Performans (düşük cihaz) | Düşük | Görünür-blok culling, obje havuzu (Unity) |

---

## Hemen Sıradaki 5 Aksiyon

1. İç playtest turu + `js/game.js` denge parametrelerini ayarla.
2. FTUE el animasyonu + ilk-kat rehberi ekle.
3. Ödüllü reklam "devam et" akışı için ekran yerini hazırla.
4. Skin veri modeli (kargo türü × palet) taslağı.
5. Unity port için mekanik parametre tablosunu (`GDD.md §12`) dondur.
