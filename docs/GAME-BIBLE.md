# 🪐 GALACTIC STACK: CHAOS CARGO — Game Bible

> **Aetheris Games** · 3D neon uzay-kargo denge-istifleme oyunu
> Bu doküman oyunun **vizyonunu, tasarımını ve teknik mimarisini** tek yerde toplar.
> Sürüm referansı: **v0.9** (Three.js 3D prototip).

---

## 1. Tek Cümlelik Vizyon

> **"Tractor-beam bir vinçten düşen kargo modüllerini mükemmel anda bırak; kuleyi
> dengede tut, esnekçe sallanan bir gökdelen ör ve sıcacık bir koloni evinden
> bir kara deliğe kadar tırman."**

Hyper-casual, tek parmakla oynanan, "kolay öğren – zor ustalaş" bir **denge
istifleme** oyunu. Apple Arcade temizliğinde görsel, el çizimi karton sci-fi
ruhu, tatmin edici bir **denge hissi** (denge/gerginlik/rahatlama döngüsü).

---

## 2. Tasarım Sütunları (Design Pillars)

1. **DENGE HİSSİ, KESME DEĞİL.** Bloklar **küçülmez, kesilmez**. Tam oturmayan
   blok kuleyi **eğer ve sallar**. Oyunun kalbi: "acaba devrilecek mi?" gerilimi
   ve düzeltince gelen rahatlama. (Tower Bloxx okulu, Ketchapp-Stack *değil*.)
2. **HER ZAMAN CANLI.** Kule esnek bir direk gibi rüzgârda hafifçe titrer,
   inişte zıplar, sallanır ve oturur. Sahne (nebula, toz, gezegen, anten ışıkları)
   nefes alır. Ölü kare yok.
3. **STÜDYO KALİTESİ GÖRSEL.** "Basit bir mobil oyun" değil, "bir sanat eseri".
   3D derinlik, yumuşak gölgeler, neon bloom, karakterli habitat modülleri.
4. **TEK PARMAK, SIFIR SÜRTÜNME.** Tek dokunuş = bırak. Menüsüz, öğreticisiz
   anlaşılır. iPad'de "linke tıkla, oyna".
5. **İLERLEME BİR YOLCULUK.** Ev → yörünge → derin uzay → olay ufku. Her bölge
   yeni palet, gökyüzü, malzeme ve kargo tipi getirir.

---

## 3. Çekirdek Döngü (Core Loop)

```
        ┌─────────────────────────────────────────────┐
        │  1. Vinç merkezde salınır, kargo asılı durur │
        │  2. Oyuncu DOKUNUR → kargo düşer             │
        │  3. Blok tam boyda konar (küçülmez)          │
        │      • Tam ortada → PERFECT (combo + shield)  │
        │      • Kaçık      → kule EĞİLİR ve SALLANIR    │
        │      • Aşırı kaçık → bloktan DÜŞER / DEVRİLİR │
        │  4. Kamera yükselir, yeni kargo gelir         │
        └───────────────────────────┬─────────────────┘
                                     ▼
                    Kat ↑  ·  Kredi ↑  ·  Bölge değişir  ·  tekrar
```

**Oturum uzunluğu:** 30–90 sn'lik "bir el daha" turları. Skor = **kat sayısı**.

---

## 4. Denge Mekaniği — Oyunun Kalbi (Deep Dive)

Bu mekanik uzun uğraş sonucu **mantıksal ve tutarlı** hale getirildi. Kritik
tasarım kararı: **görsel sallanma ile oyun mantığını ayır.**

### 4.1 Mantık (görünmez, dürüst)
- Her blok **tam boyda** (`BW×BH×BD = 1.0×0.66×1.0`) ve **bıraktığın gerçek x'te** oturur.
- Vinç **her zaman dünya merkezinde (x=0)** salınır → nişan alma **hep öngörülebilir**.
  (Eski hata: tüm kuleyi tabanından döndürüyorduk, vinç ekran dışına savruluyordu →
  "mantıksız" his. Artık kule grubu **hiç döndürülmez**.)
- **lean** = en üst bloğun merkezden kayması (`= üst bloğun x'i`). Merdiven gibi
  gerçek kayma = görünen eğim.
- **Kurallar:**
  | Durum | Koşul | Sonuç |
  |---|---|---|
  | PERFECT | `|offset| ≤ PERFECT_EPS (0.05)` | Alttaki bloğa hizalanır, combo +1 |
  | LEAN | `PERFECT_EPS < |offset| ≤ MAX_OVERHANG (0.66)` | Konar, `lean = x`, combo sıfırlanır |
  | FELL OFF | `|offset| > MAX_OVERHANG` | Alttaki bloktan kayıp düşer → game over |
  | TOPPLE | `|lean| > LEAN_LIMIT (0.92)` | Kule devrilir → game over |
- **Toparlanma:** Kaydıysan, sonraki blokları **merkeze doğru** bırakarak lean'i
  azaltıp kurtulursun (her blok alttakinden en fazla `MAX_OVERHANG` merkeze gidebilir →
  kademeli, becerikli kurtarış).

### 4.2 Görsel Sallanış (esnek, sadece kozmetik — `_flex()`)
- Her kat, alttakine **kuplajlı sönümlü burulma yayı** (torsional spring): bir
  **kırbaç** etkisi → üst katlar daha çok savrulur (esnek direk).
- İnişte taze kat **darbe (impulse)** alır, aşağı doğru **dalga** yayılır.
- Dengesizlik arttıkça hafif bir **"rüzgâr titremesi"** (idle sway) belirir → gerilim görünür.
- **~0.5 sn içinde mantıksal merdivene geri oturur** → bir sonraki nişan yine dürüst.
- Asılı kargo, vinç kablosunda **sarkaç** gibi sallanır, düşerken düzleşir.

**Denge göstergeleri:** DOM **BALANCE** çubuğu (yeşil→sarı→kırmızı iğne) +
dünyada **dikey merkez çizgisi** (plumb line) dengesizlikle parlar.

**Ayar sabitleri** (`game3d.js` başı):
```
BW,BH,BD = 1.0, 0.66, 1.0     PERFECT_EPS   = 0.05
MAX_OVERHANG = 0.66            LEAN_LIMIT    = 0.92
MAX_CENTER_SPEED = 3.4         REGEN_AT_COMBO = 3
```

---

## 5. Kargo Tipleri (Chaos Cargo)

Kat 4'ten sonra "kaos" artar; olasılık `floor` ile büyür (`pickType`).

| Tip | Renk | Davranış |
|---|---|---|
| **Standard** (metal) | camgöbeği `#3fe0d0` | Güvenilir, düz salınım |
| **Live cargo** (living) | yeşil `#4fe07a` | Salınıma yüksek-frekans titreşim biner (zor nişan) |
| **Liquid N₂** (liquid) | açık mavi `#7fe9ff` | Hafif/hızlı, düzensiz salınım (`speed ×1.25`) |
| **Anti-Grav** (blackhole) | mor `#c08bff` | İnince kuleyi **2 sn dondurur/stabilize eder** |
| **Explosive** (fragile) | kırmızı `#ff5d3d` | Perfect değilse **patlar, -1 can** (shield kurtarır) |
| **Golden cargo** | altın `#ffcf4d` | Her 5 combo'da yüklenir; +60 kredi bonus |

**Shield:** 3× perfect (veya continue) → bir sonraki hatalı/tehlikeli inişi otomatik
hizalar/kurtarır.

---

## 6. İlerleme & Bölgeler (Zones)

| Bölge | Katlar | Ruh | Palet |
|---|---|---|---|
| **Colony Surface** | 0–15 | Sıcak koloni evi | kahve/amber duvar, gündoğumu gök |
| **Orbit** | 16–40 | Yörünge istasyonu | gri-metal, lacivert gök |
| **Deep Space** | 41–70 | Derin uzay kapsülleri | soğuk metal, mor-siyah gök |
| **Event Horizon** | 71+ | Kara delik eşiği | neredeyse siyah, mor sızıntı |

Bölge geçişinde gök/sis/ışık **yumuşak cross-fade** (`_updateEnv`), banner + 25 kredi bonus.
Cephe malzemesi bölgeye göre değişir (`pod` bölgeleri daha metalik/parlak).

---

## 7. Ekonomi & Retention

- **Krediler** (🪐): her iniş +5, perfect'te `+10×combo`, golden +60, bölge geçişi +25.
  `localStorage`'da kalıcı (`gs_credits`). *(İleride: kalıcı yükseltmeler / temalar.)*
- **Best score** kalıcı (`gs_best`).
- **Continue:** oyun başına 1 hak — kuleyi yakalar, dengesiz üst katları döker, shield verir.
- **Daily Challenge:** tarihe göre sabit seed → herkese aynı kule (leaderboard'a hazır).
- **Can (♥×3):** sadece Explosive kargoyu ıskalayınca azalır.

---

## 8. Sanat Yönü (Art Direction)

- **Referans ruhu:** el çizimi karton sci-fi; robotik claw + tractor beam;
  karakterli habitat modülleri (pencerede sakinler, **balkon + korkuluk + kapı**);
  arka planda uzay istasyonları, demirli gemiler, Satürn benzeri gezegen.
- **3D uygulama:** her blok, canvas'ta prosedürel üretilen **cephe dokusu**
  (emissive pencereler, panel dikişleri, aksан şerit, balkon, kapı, numara plakası).
- **Çatı detayları** (`_decorate`): bölgeye göre eğimli çatı+baca / klima+çanak /
  anten dizisi+güneş paneli + nefes alan **beacon** ışığı. Sadece **en üst kat**
  gösterilir (üst üste binince taşmaz).
- **Atmosfer:** prosedürel **nebula** fonu, sürüklenen **toz zerreleri**, yıldız alanı,
  Satürn, drifting asteroidler, **fırlatma platformu** (parlayan disk + nabız atan neon halkalar).
- **Işık/post:** DirectionalLight + Hemisphere + rim/fill, PCF yumuşak gölge,
  ACES filmik tonemap, PMREM env-map parlaklığı, **neon kenar** (EdgesGeometry),
  ekran-blend **bloom** overlay, iniş **point-light** darbesi, perfect **ışık sütunu**.

---

## 9. Ses (Audio)

Tamamen **prosedürel WebAudio sentezi** (`js/audio.js`) — hiç dosya yok, sıfır ağırlık.
- `perfect(combo)` yükselen ton (combo ile tizleşir), `place`, `shield`, `boom`,
  `miss`, `ui`. Mute kalıcı (`gs_muted`). İlk dokunuşta init (autoplay-safe).

---

## 10. Teknik Mimari

### 10.1 Stack
- **Vanilla JS + Three.js r149 (UMD)** — WebGL 3D. Framework yok, build step minimal.
- Tek dosya dağıtım: `build_artifact.mjs` her şeyi `dist/play.html`'e **inline** eder
  (Three.js dahil, CDN yok, CSP-safe, ~666 KB, self-contained). Claude Artifact olarak yayınlanır.
- Prosedürel her şey: dokular (canvas), ses (WebAudio), RNG (seeded `mulberry32`).

### 10.2 Dosya Haritası
| Dosya | Satır | Rol |
|---|---:|---|
| `js3d/game3d.js` | ~919 | **Tüm 3D oyun** (sahne, mantık, VFX, HUD wiring, boot) |
| `js/utils.js` | 82 | Matematik/RNG/renk yardımcıları (`U.*`) |
| `js/audio.js` | 143 | Prosedürel WebAudio sentezleyici (`Audio.*`) |
| `css/style.css` | 181 | HUD / neon tema / overlays / balance meter |
| `index.html` | 94 | DOM iskeleti + script yükleme |
| `build_artifact.mjs` | 18 | Tek-dosya `dist/play.html` üretici |

> Not: `js/game.js, cargo.js, background.js, particles.js, main.js` eski **2D**
> prototipin dosyaları (v0.1–v0.4). 3D sürüm `utils.js` + `audio.js`'i yeniden kullanır.

### 10.3 Sınıf & Render Hattı
- Tek sınıf **`Game3D`**. `boot()` onu kurar, HUD'a bağlar, `requestAnimationFrame` döngüsü.
- **State machine:** `menu → aiming → dropping → (perfect|lean|explode|topple) → aiming | over`.
- **Callbacks (HUD köprüsü):** `onState, onScore, onOver, onBanner, _onPopup`.
- **Determinizm:** iki seeded RNG — `rng` (oyun), `fxRng` (efekt). `?seed=` veya daily seed.

### 10.4 Kod Haritası (method → görev)
```
constructor / _initThree      renderer, sahne, ışık, env, gök, platform, gezegen,
                              yıldız, asteroid, atmosfer, propKit, landLight, claw
_buildAtmosphere              nebula + toz + zemin diski + neon halkalar
_propKit / _decorate          çatı props geometrileri + kata çatı detayı ekleme
_makePlanet / _makeClaw       Satürn + vinç/tractor-beam
facadeMaterials (modül fn)    canvas cephe dokusu (pencere/balkon/kapı/plaka + emissive)
reset / start / startDaily    tur kurulumu, seed çözümü, temizlik
continueRun / _restack        yakalanan devrilmeyi toparlama
_spawnActive / _addBlock      yeni kargo / yerleşik blok üretimi
onTap                         bırakma girişi
update                        ana tik: instab, kamera, atmosfer, alt-sistemler
_aim / _drop                  salınım+sarkaç / düşüş+iz
_flex                         ⭐ elastik kule sallanışı (yay+kırbaç, kozmetik)
_resolve                      iniş kararı (perfect/lean/felloff/explode/shield)
_perfect / _lean / _checkTopple  combo, denge, devrilme kontrolü
_commit                       bloğu yerleştir, darbe/ripple, skor, banner, bölge
_explode / _topple / _gameOver   patlama / devrilme / oyun sonu
_burst/_trail/_shockwave/_beamColumn/_updateParts   partikül & VFX
_render / _bloom / _resize    çizim + bloom + responsive
boot                          HUD bağlama, input, mute, pause, balance meter, loop
```

### 10.5 Build & Test
```bash
node build_artifact.mjs        # → dist/play.html (tek dosya)
```
- **Görsel doğrulama:** Playwright (swiftshader WebGL) headless. Headless'ta rAF
  kısıtlı olduğu için oyun `g.update()/g._resolve()` ile **doğrudan** sürülür,
  ekran görüntüsü alınır. Mekanik ayrıca mantık testiyle doğrulanır
  (perfect→lean 0, kaçıklar birikip `LEAN_LIMIT`'te devrilir).

---

## 11. Yol Haritası (Roadmap)

### ✅ Yapıldı (v0.1 → v0.9)
- 2D prototip → **gerçek 3D** (Three.js) geçişi
- Denge mekaniği **mantıksal olarak** düzeltildi (stabil nişan, dürüst lean)
- Atmosfer (nebula/toz/platform), çatı detayları, iniş juice'u
- **Elastik kule sallanışı** + habitat-modül cepheleri (balkon/kapı) + asılı sarkaç
- Prosedürel ses, bölgeler, combo/shield/golden, daily, continue, kalıcı skor/kredi

### 🎯 Sıradaki (öneri)
1. **Karakterler** 👽 — balkonlarda el sallayan uzaylı/robot/astronot; perfect'te tepki
2. **Arka plan derinliği** 🏙 — uzak istasyon kuleleri + demirli kargo gemisi silüetleri
3. **Combo şovu** — zincir büyüdükçe renk/hız çizgileri, ekran kenarı parıltısı
4. **Meta ilerleme** — kredilerle claw/tema/başlangıç-bonusu yükseltmeleri
5. **Ses & müzik** — bölgeye göre ambient katman, dinamik yoğunluk
6. **Onboarding** — ilk 3 kat için nazik ipucu, "aim center" öğretimi
7. **Native paket** — Capacitor/PWA ile App Store'a iPad build

### 🔮 Uzak vizyon
Leaderboard'lar, haftalık etkinlikler, kozmetik dükkânı, "kule fotoğrafı" paylaşımı,
farklı gezegen/biyom setleri.

---

## 12. Açık Kararlar / Notlar

- **Neden Unreal değil?** Sorun motor değil, tasarım hatasıydı (çözüldü). Three.js/WebGL
  bu hyper-casual tür için fazlasıyla yeterli; tarayıcıda anında test + hafif paket avantajı.
- **Perfect artık kuleyi "düzeltmez"** (o özellik, hataya yol açan ayrık dinamik lean'i
  gerektiriyordu). Toparlanma artık merkeze doğru bırakarak yapılır — daha becerikli, daha adil.
- **Sallanış görseldir:** aiming'in dürüstlüğünü korumak için kısa sürede oturur.

---

*Bu doküman canlı bir belgedir; her sürümde güncellenir. — Aetheris Games*
