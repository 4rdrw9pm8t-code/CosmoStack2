# 🎮 Galactic Stack: Chaos Cargo — Oyun Tasarım Dökümanı (GDD)

> **Stüdyo:** Aetheris Games · **Belge sürümü:** 1.0 · **Durum:** Prototip v0.1 çalışır
> **Tür:** Hyper-casual / Arcade · Timing-Stacker · **Platform:** iOS & Android (mobil web prototipi mevcut)

---

## 1. Yüksek Konsept

> *"Elektromanyetik bir vinçten sarkan uzay kargosunu tam zamanında bırak; jilet gibi istifle, kaotik yükleri dengede tut ve kuleni çölden kara deliğe kadar tırmandır."*

Klasik "kule dizme + zamanlama" mekaniğini (telife tabi olmayan çekirdek oynanış) alıp, üzerine **benzersiz cyberpunk/absürt uzay kargosu** teması, **kaotik kargo fizikleri** ve **yoğun juice** (his) katmanı ekliyoruz. Hedef: Flappy Bird gibi 5 saniyede öğrenilen ama "bir el daha" dedirten döngü.

### Neden işe yarar (tasarım tezi)
- **Tek parmak, tek karar:** Erişilebilirlik tavanda, giriş engeli sıfır.
- **Öngörülebilir kaos:** Oyuncu ustalaştıkça değişkenleri (rüzgar, canlı kargo, meteor) okumayı öğrenir → yetenek tavanı yüksek.
- **Görsel ödül döngüsü:** Perfect combo → yükselen melodi + kalkan + kule genişlemesi = dopamin.

---

## 2. Hukuk & Telif Konumu (özet)

| Konu | Durum |
|---|---|
| Çekirdek mekanik (istifleme, salınım, kesim) | ✅ Telife tabi değil — serbest |
| Rakip görselleri/karakter/UI kopyası | ❌ Yasak — kaçınılıyor |
| Bizim çözümümüz | Özgün cyberpunk uzay-kargo teması, özgün prosedürel görseller, özgün isim & palet |

Prototipteki tüm görseller **koda gömülü prosedürel çizimlerdir** (harici asset yok) → telif riski sıfır, dosya boyutu minimal.

---

## 3. Oyun Kimliği

- **İsim:** Galactic Stack: Chaos Cargo
- **Hedef kitle:** 13+ hyper-casual/arcade oyuncuları; kısa oturumlar (30–120 sn).
- **Oturum uzunluğu:** ~45 sn ortalama, sonsuz mod.
- **İş modeli:** Ödüllü reklam + kozmetik (skin) IAP + reklamsız tek seferlik satın alım.
- **Kuzey yıldızı metrik:** D1 retention ≥ %40, oturum/gün ≥ 4.

---

## 4. Çekirdek Döngü

```
SALINIM → BIRAK (tap) → KESİM/PERFECT değerlendirme → SKOR + JUICE → yeni kargo
   ▲                                                                      │
   └──────────────────────────────────────────────────────────────────────┘
```

1. **Salınım:** Kargo, ekran üstündeki elektromanyetik vinçten sinüs dalgasıyla sağa-sola sallanır. Yükseklik arttıkça **genlik ve hız** artar.
2. **Bırak (tap):** Tek dokunuş kutuyu kulenin üstüne düşürür.
3. **Değerlendirme:**
   - **Perfect** (|offset| ≤ 5 px): kesim yok, combo +1, yükselen synth notası.
   - **Kesim:** taşan kısım kırmızı plazma jiletiyle kesilir → kule daralır, combo sıfırlanır.
   - **Tam ıskalama** (örtüşme yok): kule tamamlanamaz → oyun sonu.
4. **Ödül:** Skor (= kat sayısı) artar, juice tetiklenir, sıradaki kargo üretilir.

### Combo & rahatlama döngüsü
- Ardışık Perfect'ler **do-re-mi-fa** şeklinde yükselen synth dizisi çalar (pentatonik).
- Her **3× combo**'da: kesilen genişlik geri kazanılır (+16 px), kule tepesine **koruyucu kalkan aurası** belirir.
- **Kalkan:** Bir sonraki hatayı (kesim / tam ıska / patlama) tamamen emer → risk-ödül dengesi.

---

## 5. Kaotik Kargo Türleri (mekanik çeşitliliği)

| Tür | Renk | Fizik davranışı | Tetikleyici |
|---|---|---|---|
| **Standart** | Cyan `#3fe0d0` | Öngörülebilir salınım | Her zaman (ilk 4 kat garanti) |
| **Canlı Kargo** | Yeşil `#4fe07a` | İçindeki yaratık koşar → yüksek frekanslı ikincil sinüs, ağırlık merkezi kayar | Kat 4+ |
| **Sıvı Azot** | Buz mavisi | Çok hafif (ağırlık 0.55), düzensiz yalpalama, salınım %25 hızlı | Kat 4+ |
| **Anti-Graviti** | Mor `#b06bff` | Yerleştiğinde kuleyi **2 sn dondurur** (nefes anı) | Kat 4+ (nadir) |
| **Patlayıcı** | Kırmızı `#ff3d6e` | Mükemmele yakın oturmazsa **patlar → -1 can** | Kat 4+ (nadir) |

**Zorluk eğrisi:** Özel kargo olasılığı kat ile `%15 → %62` arasında artar (`chaos = map(floor, 4, 60)`).

---

## 6. Çevre Faktörleri

- **Uzay Rüzgarı (kat 8+):** Düşen kutunun yatay yönünü saptırır; ekranda sürüklenen çizgilerle görselleşir. Rastgele yön/şiddet, 2.5–5 sn'de bir değişir.
- **Meteorlar & Uzay Çöpü (kat 14+):** Ekranı yatay geçer; salınan kutuya çarparsa **ani salınım darbesi** (jolt) uygular → sarsıntı + kıvılcım.
- **Kule Sallanması:** Kule yükseldikçe ve tepesi daraldıkça bütün kule hafifçe yalpalar (canlı kule hissi); anti-graviti kargo bunu dondurur.

---

## 7. İlerleme & Atmosfer (arka plan katmanları) — "evden uzaya"

Tema: oyuncu **koloni yüzeyinde** başlar, kargo modüllerini istifleyerek yörüngeye ve
derin uzaya tırmanır. Referans görselinden türeyen sıcak-gece paleti.

| Kat | Bölge | Atmosfer |
|---|---|---|
| 0–15 | **Koloni Yüzeyi** | Kumul silueti, yan **dok platformları** (ön plan çerçevesi), orta planda **uzay istasyonları** (saucer/kule/gemi), gökte **halkalı gezegen** |
| 15–40 | **Yörünge** | Yüzey geri çekilir, yıldız alanı yoğunlaşır, istasyonlar süzülür |
| 40–70 | **Derin Uzay** | Uzak gezegenler, koyu kozmik gradyan |
| 70+ | **Olay Ufku** | Arkada dönen **kara delik** girdabı |

Geçişler yumuşak renk-karışımıyla (blend) yapılır; paralaks yıldız alanı ve gök cisimleri
kamera kaydırmasına göre farklı hızlarda kayar (derinlik hissi).

### Görsel yön (referans-güdümlü) — "ev katları, evden uzaya"
- **Sanat tarzı:** Elle-çizilmiş chunky çizgi-roman siluetleri + kalın outline, cel-shade — *Apple Arcade temizliği* ama kişilikli, cozy.
- **Kule = büyüyen bina:** Her yerleşen modül bir **bina katıdır** (konteyner değil). Mimari yükseldikçe değişir:
  - **home (0–15):** cozy ev katları — sıcak sarı ışıklı pencereler (içinde silüetler), kapı, çiçeklikli balkon, eğimli saçak, terracotta/ahşap tonları.
  - **apt (15–40):** apartman blokları — pencere ızgarası, çatı klima üniteleri + anten, soğuk beton cepheler.
  - **pod (40+):** uzay habitat pod'ları — cyan lomboz pencereler, panel ışıkları, anten.
- **Teslim → kat dönüşümü:** Vinçten inen parça "teslim edilen bir oda"dır (büyük pencere + kapı + tür rozeti); yerleşince o zonun mimarisine bürünüp içi dolu bir kata dönüşür.
- **Robotik pençe + tractor beam:** Mafsallı kavrayıcı kutuyu tutar; cyan enerji konisi ve halkalarla bırakır.
- **Karakterler:** Her katta pencerede silüet + balkonda uzaylı/robot/astronot; kule sallandıkça panikleyip kollarını kaldırır, sakinken el sallar (canlı kule).

---

## 8. "Juice" / His Katmanı

Hyper-casual'da retention'ın %50'si his kalitesindedir. Uygulananlar:

- **Ekran sarsıntısı** (kesim 5, patlama 14) — sönümlenerek.
- **Renk flaşı** — perfect=altın, kesim=kırmızı, kalkan=mavi.
- **Parçacıklar** — plazma kıvılcımı, perfect yıldız patlaması, patlama bulutu, düşen debris.
- **Prosedürel synth ses** (WebAudio) — yerleşme tık'ı, yükselen combo notaları, plazma zzt kesimi, patlama, kalkan.
- **Haptik** (navigator.vibrate) — yerleşme 12ms, kesim 30ms, perfect 15ms, patlama 80ms.
- **Combo popup** — easeOutBack ölçekli, yukarı süzülen metin.
- **Canlı kule** — kargo pencerelerindeki minik uzaylılar sallantıda cama yapışır (panik), perfect'te sakinleşir.

---

## 9. Skor & Meta (prototip + hedef)

- **Skor = kat sayısı** (HUD'da "KARGO"). `localStorage`'da rekor tutulur.
- **Kredi ekonomisi:** her yerleşen kat +5 kredi, her Perfect +10×combo kredi (HUD'da "KREDİ" 🪐, kalıcı olarak `localStorage`'da birikir) → skin/yükseltme meta'sının temeli.
- İzlenen istatistikler: toplam Perfect, en iyi combo, ulaşılan bölge, can.
- **Hedef meta (yol haritası):** günlük görevler, liderlik tabloları, kargo skinleri, vinç yükseltmeleri, sezon geçişi.

---

## 10. Kontroller

| Girdi | Aksiyon |
|---|---|
| Ekrana dokunuş / sol tık | Kargoyu bırak (menüde: başlat) |
| `Space` / `↓` / `Enter` | Bırak (masaüstü test) |
| `M` | Ses aç/kapa |

---

## 11. Teknik Mimari (prototip)

- **Motor:** Saf JavaScript + HTML5 Canvas 2D (bağımlılık yok, harici asset yok).
- **Mantıksal çözünürlük:** 480×800 sabit; DPR-farkında letterbox ölçekleme → tüm mobil ekranlara oturur.
- **Modüller:**
  - `utils.js` — matematik, easing, deterministik RNG (mulberry32), renk yardımcıları
  - `audio.js` — WebAudio prosedürel synth motoru
  - `particles.js` — parçacık sistemi
  - `cargo.js` — kargo türleri + prosedürel konteyner çizimi
  - `background.js` — yükseklik-tabanlı paralaks atmosfer
  - `game.js` — durum makinesi, fizik, kesim, combo, çevre
  - `main.js` — responsive canvas, girdi, döngü, UI köprüsü
- **Determinizm:** Seed'li RNG → tekrar oynanabilir/adil zorluk; ileride "günün seed'i" moduna hazır.
- **Performans:** Sadece görünür bloklar çizilir; `dt` sınırlaması ile spiral-of-death koruması.

> **Not:** Üretim hedefi Unity/C# (GDD'deki gibi). Web prototipi hızlı iterasyon, playtest ve pazarlama demoları için "dikey dilim" görevi görür; tüm mekanik parametreleri (genlik, hız, eşikler) doğrulanmış olarak Unity'ye taşınabilir.

---

## 12. Tasarım Parametreleri (dengeleme tablosu)

| Parametre | Değer | Not |
|---|---|---|
| Blok/modül yüksekliği | 46 px | Karakter+balkon için |
| Taban genişliği | 132 px | Başlangıç |
| Minimum genişlik | 10 px | Altına inilemez |
| Perfect toleransı | 5 px | Combo için |
| Combo→ödül eşiği | 3 | Kalkan + genişleme |
| Genişleme miktarı | +16 px | Taban ile sınırlı |
| Salınım genliği | W·0.14 → W·0.44 | Kat 0→45 |
| Salınım hızı | 1.5 → 3.3 rad/s | Kat 0→45 (sıvı ×1.25) |
| Rüzgar başlangıcı | Kat 8 | |
| Meteor başlangıcı | Kat 14 | |
| Başlangıç can | 3 | Sadece patlayıcı kargo düşürür |

Bu parametreler `js/game.js` üstünde tek yerde toplanmıştır → dengeleme kolay.

---

## 13. Erişilebilirlik & Ayarlar

- Ses aç/kapa (kalıcı).
- Yüksek kontrastlı palet + kalın outline, büyük dokunma hedefleri.
- **Yol haritası:** renk körü modu (kargo türlerine desen/glif eklenmiş — zaten glif var), haptik aç/kapa, sol/sağ el düzeni.

---

## 14. Açık Sorular / Sonraki Tasarım Kararları

1. Can sistemi mi yoksa saf tek-hata mı? (Şu an: tam ıska = anında sonu, patlayıcı = -1 can) — playtest ile netleşecek.
2. Perfect toleransı sabit mi, yükseklikle daralmalı mı?
3. Kalkan tek kullanımlık mı, süreli mi?
4. Boss/"gümrük kontrol" olayları eklenmeli mi (her 25 katta)?
