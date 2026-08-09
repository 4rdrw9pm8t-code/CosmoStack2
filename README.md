# 🚀 Galactic Stack: Chaos Cargo

**Aetheris Games** · Neon uzay-kargo istifleme oyunu · Hyper-casual / Arcade

Elektromanyetik bir vinçten sarkan uzay kargosunu tam zamanında bırak, jilet gibi
istifle, kaotik yükleri dengede tut ve kuleni **çölden kara deliğe** kadar tırmandır.
Bağımlılık yok, harici asset yok — saf HTML5 Canvas + JavaScript.

![Galactic Stack: Chaos Cargo oynanış](assets/preview.png)

## ▶️ Oynamak için

Herhangi bir modern tarayıcıda `index.html` dosyasını aç. Yerel sunucu gerekmez:

```bash
# seçenek 1: doğrudan aç
open index.html            # macOS
xdg-open index.html        # Linux

# seçenek 2: basit yerel sunucu (mobil test için)
python3 -m http.server 8000
# → telefonundan http://<bilgisayar-ip>:8000
```

**Kontroller:** dokun/tıkla = kargoyu bırak · `Space`/`↓`/`Enter` = bırak · `M` = ses.

## 🎮 Öne çıkan mekanikler

- **Salınım + jilet kesim:** Sinüs fiziğiyle sallanan kargo, tam oturmazsa kırmızı plazma jiletiyle kesilir.
- **Perfect combo:** Ardışık mükemmel atışlar yükselen synth notaları çalar; 3×'te kalkan + kule genişlemesi.
- **5 kaotik kargo türü:** standart, canlı (yalpalar), sıvı azot (hafif), anti-graviti (dondurur), patlayıcı (mükemmel ol!).
- **Çevre:** uzay rüzgarı düşüşü saptırır, meteorlar salınıma çarpar.
- **3 atmosfer:** çöl gezegeni → yörünge → derin uzay (kara delik).
- **Juice:** ekran sarsıntısı, renk flaşı, parçacıklar, prosedürel WebAudio synth, haptik titreşim.

## 📁 Proje yapısı

```
index.html          — giriş noktası, HUD & menü DOM
css/style.css       — neon tema
js/
  utils.js          — matematik, easing, deterministik RNG, renk
  audio.js          — WebAudio prosedürel synth motoru
  particles.js      — parçacık sistemi
  cargo.js          — kargo türleri + prosedürel çizim
  background.js     — yükseklik-tabanlı paralaks atmosfer
  game.js           — durum makinesi, fizik, kesim, combo, çevre
  main.js           — responsive canvas, girdi, döngü, UI
docs/
  GDD.md            — oyun tasarım dökümanı
  ROADMAP.md        — üretim yol haritası
```

## 🛠️ Teknik

- Saf JS + Canvas 2D, sıfır bağımlılık, sıfır harici görsel/ses (hepsi prosedürel).
- 480×800 mantıksal çözünürlük, DPR-farkında letterbox → tüm mobil ekranlar.
- Seed'li RNG (mulberry32) → adil/tekrarlanabilir zorluk, "günün seed'i" moduna hazır.

Dengeleme parametreleri `js/game.js` üstünde tek blokta toplanmıştır. Ayrıntı için
[`docs/GDD.md`](docs/GDD.md) ve [`docs/ROADMAP.md`](docs/ROADMAP.md).

---
*Prototip v0.1 — üretim hedefi Unity/C# (bkz. yol haritası Faz 2).*
