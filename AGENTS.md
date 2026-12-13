# AGENTS.md — 3D Web Deprem Simülasyonu ve Oda Tasarımı (Topluma Hizmet Uygulamaları)

Bu belge, **Topluma Hizmet Uygulamaları** dersi kapsamında geliştirilen **3D Web Tabanlı Deprem Simülasyonu ve Güvenli Oda Tasarımı** projesinin mimarisini, hedeflerini, oyun döngüsünü ve teknik standartlarını tanımlar. Projede çalışan tüm yapay zeka ajanları ve geliştiriciler bu dosyadaki kuralları referans almalıdır.

---

## 1. Proje Vizyonu ve Eğitsel Amaç

- **Temel Amaç:** Kullanıcıların (öğrenciler, gençler ve yetişkinler) kendi yaşam alanlarını 3 boyutlu izometrik bir ortamda tasarlayarak veya hazır odaları kullanarak deprem anında yaşanabilecek yapısal olmayan tehlikeleri (eşya devrilmesi, cam kırılması, çıkış yolunun kapanması vb.) güvenli bir simülasyon ortamında deneyimlemelerini sağlamak.
- **Kazanımlar:**
  1. **Eşya Sabitleme Bilinci:** Gardırop, kitaplık, TV, vitrin, şifonyer gibi devrilebilir eşyaların duvara sabitlenmesinin (L-demiri/aparat) hayati önemini görsel ve fiziksel olarak kavramak.
  2. **Güvenli ve Tehlikeli Alanları Tanıma:** Odadaki güvenli bölgeleri (sağlam masa altı/yanı, sabitlenmiş/alçak dolgun eşya yanı, iç duvar köşeleri) ve yüksek riskli bölgeleri (pencere önleri, sabitlenmemiş yüksek mobilya önleri, sarkıt avize altı) ayırt etmek.
  3. **Doğru Davranış ("Çök - Kapan - Tutun"):** Deprem sırasında panikle koşmak yerine önceden belirlenmiş güvenli noktada **Çök - Kapan - Tutun** hareketini uygulamanın önemini öğrenmek.
  4. **Tahliye Yolu Güvenliği:** Kapı arkasına veya çıkış koridoruna devrilebilecek eşyaların deprem sonrası tahliyeyi nasıl engelleyebileceğini görmek.

---

## 2. Temel Özellikler ve Uygulama Modları

Uygulama birbirini tamamlayan **3 ana mod** üzerinden çalışır:

### A. Oda Tasarım ve Düzenleme Modu (`DESIGN`)
- **İzometrik 3D Kamera:** `OrthographicCamera` kullanılarak odaya üst-çapraz izometrik açıdan bakılır. Kullanıcı kamerayı 90° açılarla veya serbest yörüngede döndürebilir ve yakınlaştırabilir (zoom). Duvarlar kamera açısına göre otomatik yarı saydamlaşır veya gizlenir (cutaway view).
- **Grid (Izgara) Tabanlı Yerleştirme:**
  - Kullanıcılar mobilya kataloğundan eşya seçip odaya yerleştirebilir, 90° döndürebilir, taşıyabilir ve silebilir.
- **Eşya Sabitleme Mekanizması:**
  - Devrilebilir veya düşebilir eşyalara tıklandığında **"Duvara Sabitle (L-Demiri Tak)"** seçeneği bulunur.
  - Sabitlenen eşyaların üzerinde yeşil bir kilit/sabitleme ikonu ve görsel bağlantı aparatı belirir.
- **Karakter / Güvenli Nokta Seçimi:**
  - Oyuncu, deprem anında karakterin odanın neresinde **Çök-Kapan-Tutun** yapacağını belirler (veya deprem başladığında karakteri güvenli noktaya yönlendirir).
- **Güvenlik Bölgeleri Önizlemesi (İsteğe Bağlı Katman):**
  - Eğitim amaçlı olarak zeminde **Kırmızı (Tehlikeli)**, **Sarı (Orta Risk)** ve **Yeşil (Güvenli)** alanları gösteren ısı haritası (Safety Heatmap) açılıp kapatılabilir.

### B. Hazır Odalar (Preset Senaryoları)
Kullanıcılar sıfırdan oda kurmak dışında önceden hazırlanmış senaryoları yükleyip doğrudan test edebilir veya hataları düzelterek güvenli hale getirebilir:
1. **Öğrenci / Yatak Odası:** Pencere kenarında yatak, yatak başında ağır tablo/raf, sabitlenmemiş kitaplık ve çalışma masası.
2. **Oturma Odası (Salon):** Sabitlenmemiş TV ünitesi ve televizyon, vitrin, büyük sarkıt avize, çıkış kapısının hemen yanında yüksek kitaplık.
3. **Çocuk Odası / Sınıf:** Oyuncak dolapları, ranzalar/sıralar, geniş pencereler ve sabitlenmemiş dolaplar.

### C. Deprem Simülasyonu Modu (`SIMULATION`)
- **Deprem Parametreleri:**
  - Büyüklük seçimi: **Hafif (4.5 Mw)**, **Orta (6.0 Mw)**, **Şiddetli (7.4 Mw)**.
  - Gerçekçi deprem fazları: Önce dikey/hızlı **P Dalgası** (başlangıç sarsıntısı), ardından yatay/yıkıcı **S Dalgası** (ana sarsıntı) ve sönümlenme.
- **3D Fizik ve Etkileşimler:**
  - Oda zemini ve duvarlar deprem dalgasına göre sarsılır.
  - **Sabitlenmemiş** yüksek ağırlık merkezli eşyalar (kitaplık, gardırop, TV, vazo) fizik motoru ile sallanır, devrilir veya düşer.
  - **Sabitlenmiş** eşyalar sarsılır ancak devrilmez.
  - Şiddetli depremde pencere camları çatlar/kırılır ve pencere önü tehlike bölgesine cam parçaları saçılır.
  - Kapı önüne devrilen eşya varsa **"Çıkış Yolu Kapandı!"** uyarısı tetiklenir.
  - Karakter seçilen noktada **Çök-Kapan-Tutun** pozisyonu alır; üzerine nesne düşüp düşmediği veya tehlike alanında kalıp kalmadığı gerçek zamanlı tespit edilir.

### D. Deprem Sonrası Değerlendirme ve Eğitim Raporu (`REPORT`)
Simülasyon bittiğinde kullanıcıya detaylı bir **Deprem Güvenlik Karnesi** sunulur:
- **Toplam Güvenlik Puanı (0 - 100)** ve Başarı Rozeti.
- **Olay Özeti:**
  - Devrilen eşyalar listesi ve nasıl önlenebileceği.
  - Sabitlendiği için devrilmeyen eşyalar (doğru uygulamalar).
  - Karakterin konum analizi (Güvenli bir noktada mıydı? Üzerine eşya/cam düştü mü?).
  - Tahliye kapısı açık kaldı mı?
- **Eğitici Tavsiyeler:** AFAD rehberlerine uygun somut iyileştirme önerileri ve **"Odayı Düzenle & Tekrar Test Et"** butonu.

---

## 3. Eşya Kataloğu ve Fiziksel Özellikler

Her eşya veri modelinde aşağıdaki nitelikleri taşır:
- `id`, `name`, `category` (`heavy_furniture`, `safe_furniture`, `electronics_decor`, `structural`)
- `dimensions`: `[width, height, depth]` (metre/birim cinsinden)
- `canBeAnchored`: Duvara sabitlenebilir mi? (`boolean`)
- `isAnchored`: Şu an sabitlenmiş mi? (`boolean`)
- `toppleThreshold`: Devrilmeye başlayacağı ivme/şiddet eşiği
- `dangerZone`: Devrildiğinde veya kırıldığında etki edeceği tehlike alanı (yön ve mesafe)
- `safeZone`: Yanında/altında güvenli "Çök-Kapan-Tutun" alanı oluşturuyor mu? (Örn. Sağlam masa, baza/yatak yanı, koltuk yanı)
- `educationalTip`: Eşyaya özel deprem güvenliği bilgisi.

---

## 4. Teknoloji Yığını (Tech Stack)

- **Uygulama Çatısı:** React 18+ & TypeScript & Vite
- **Stil & UI:** Tailwind CSS + Lucide Icons (modern, anlaşılır, oyunlaştırılmış eğitim arayüzü)
- **3D Grafik Motoru:**
  - `three` (Three.js)
  - `@react-three/fiber` (React için Three.js deklaratif yapısı)
  - `@react-three/drei` (`OrthographicCamera`, `OrbitControls`, `Html`, `ContactShadows`, `RoundedBox`, `Text` vb.)
- **Fizik / Simülasyon:**
  - `@react-three/rapier` veya deterministik rijit cisim + kinematik devrilme/çarpışma simülasyonu (Web tarayıcılarında 60 FPS akıcılık ve %100 tekrarlanabilir eğitici sonuçlar için).
- **Durum Yönetimi (State Management):** `zustand` (oda eşyaları, aktif mod, seçili eşya, deprem şiddeti, simülasyon verileri ve rapor sonuçları).
- **Ses Efektleri:** Web Audio API tabanlı sentetik ses motoru (harici ses dosyası bağımlılığı olmadan deprem uğultusu, eşya devrilme, cam kırılma ve arayüz sesleri).

---

## 5. Önerilen Klasör Yapısı

```text
c:\Users\Alper\Desktop\Deprem simülasyonu\
├── AGENTS.md
├── package.json
├── index.html
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── types/
│   │   └── simulation.ts        # Eşya, oda, deprem ve rapor veri tipleri
│   ├── data/
│   │   ├── furnitureCatalog.ts  # Tüm 3D eşya tanımları, risk/güvenlik kuralları ve AFAD ipuçları
│   │   └── presetRooms.ts       # Hazır oda senaryoları (Öğrenci Odası, Salon, Çocuk Odası)
│   ├── store/
│   │   └── useSimulationStore.ts # Zustand state yönetimi (oda, kamera, simülasyon, skor)
│   ├── utils/
│   │   ├── safetyAnalyzer.ts    # Güvenli/tehlikeli bölge hesaplama ve deprem sonrası karne üretici
│   │   └── soundEffects.ts      # Web Audio API deprem ve etkileşim sesleri
│   └── components/
│       ├── canvas/
│       │   ├── IsometricScene.tsx    # Ana 3D sahne, izometrik kamera ve ışıklandırma
│       │   ├── RoomStructure.tsx     # Zemin, ızgara (grid), duvarlar, kapı ve pencereler
│       │   ├── FurnitureItem3D.tsx   # Eşyaların 3D modelleri, sabitleme aparatları ve devrilme fiziği
│       │   ├── SafetyHeatmap3D.tsx   # Zeminde güvenli (yeşil) ve tehlikeli (kırmızı) bölge gösterimi
│       │   └── PlayerCharacter3D.tsx # Çök-Kapan-Tutun yapan 3D karakter modeli
│       └── ui/
│           ├── TopBar.tsx            # Mod geçişi, hazır oda seçimi, deprem şiddeti ve başlat butonu
│           ├── FurnitureSidebar.tsx  # Eşya ekleme kataloğu ve seçili eşya düzenleme (Sabitle/Döndür/Sil)
│           ├── SimulationHUD.tsx     # Deprem anında sismograf, geçen süre, P/S dalgası ve anlık uyarılar
│           ├── ReportModal.tsx       # Deprem sonrası detaylı güvenlik karnesi ve eğitim notları
│           └── GuideModal.tsx        # Deprem öncesi/sırası/sonrası interaktif eğitim rehberi
```

---

## 6. Geliştirme Kuralları ve Ajan Talimatları

1. **Eğitsel Doğruluk (AFAD Standartları):**
   - Deprem anında doğru davranış her zaman **"Çök - Kapan - Tutun"** olarak vurgulanmalıdır.
   - Balkonlara, merdivenlere, asansörlere yönelmenin ve pencerelere yakın durmanın tehlikeli olduğu açıkça belirtilmelidir.
   - Sağlam masa altı (tutunarak) veya sağlam/dolgun eşyaların (baza, kanepe, sabitlenmiş alçak mobilya) yanı güvenli alan olarak modellenmelidir.
2. **Harici Varlık (Asset) Bağımlılığı Olmadan Çalışabilirlik:**
   - 3D eşyalar (kitaplık, gardırop, yatak, masa, TV, pencere, avize, koltuk vb.) `@react-three/drei` ve Three.js geometrileriyle detaylı, renkli, stilize (Low-Poly Isometric Room tarzında) prosedürel bileşenler olarak inşa edilmelidir. Böylece kırık model linki veya yükleme hatası yaşanmaz.
3. **Kullanıcı Deneyimi (UX) ve Görsel Netlik:**
   - Tüm arayüz **Türkçe**, sade ve anlaşılır olmalıdır.
   - Sabitlenmiş ve sabitlenmemiş eşyalar görsel olarak kolayca ayırt edilmelidir (örn. sabitlenmemiş riskli eşyalarda turuncu ünlem ikonu, sabitlenmiş eşyalarda yeşil kilit/L-demiri ikonu).
   - İzometrik kamerada eşya yerleştirirken ızgara (grid) hizalaması ve çakışma kontrolü kullanıcıyı yormadan akıcı çalışmalıdır.
4. **Simülasyon Gerçekçiliği:**
   - Deprem sırasında sismograf dalgası, kamera/oda sarsıntısı, eşyaların devrilme animasyonu/fiziği, cam kırılma efekti ve karakterin "Çök-Kapan-Tutun" pozisyonu eşzamanlı çalışmalıdır.

---

## 7. Geliştirme Yol Haritası (Fazlar)

- **Faz 1 — Proje Kurulumu ve Veri Mimarisi:** Vite + React + TypeScript + Three.js (`@react-three/fiber`, `@react-three/drei`) + Tailwind kurulumu, eşya kataloğu ve hazır oda verilerinin oluşturulması.
- **Faz 2 — 3D İzometrik Oda ve Tasarım Editörü:** İzometrik kamera, duvar/zemin/pencere/kapı yapısı, ızgara üzerinde eşya ekleme, seçme, döndürme, taşıma, silme ve **Duvara Sabitleme** sistemi.
- **Faz 3 — Güvenlik Analizi ve Isı Haritası:** Eşyaların konumuna ve sabitlenme durumuna göre odadaki tehlikeli (devrilme/cam kırılma) ve güvenli (Çök-Kapan-Tutun) alanların 3D zeminde görselleştirilmesi ve 3D karakterin konumlandırılması.
- **Faz 4 — Deprem Simülasyonu ve Fizik/Animasyon:** P ve S dalgaları, şiddet seçimi (4.5 - 7.4 Mw), sabitlenmemiş eşyaların devrilmesi, avize sallanması, cam kırılması, sismograf HUD ve ses efektleri.
- **Faz 5 — Eğitim Karnesi ve Hazır Senaryolar:** Deprem sonrası detaylı puanlama, hata/doğru analizi, AFAD deprem bilinci rehberi ve hazır odalarla (Öğrenci Odası, Salon, Çocuk Odası) tam test.
