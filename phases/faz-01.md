# Faz 01: Tasarım sistemi ve adaptif kabuk

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 00

## Yapılacaklar
- [x] Tema token’ları (aydınlık/karanlık), temel bileşenler
- [x] Telefon/dikey tablette alt gezinme, geniş ekranda yan panel
- [x] tr/en sözlük ve en geri dönüşü; yükleniyor/boş/hata/çevrimdışı bileşenleri
- [x] Gezinme yapısı `design/referanslar/mobil-ekran-duzeni.md` dosyasına göre kurulur: sol çekmece menü, alt gezinme, üst çubuk
- [x] Çekmece menüsü maddeleri: Kataloglar, Ders Notları, 3D Ders Anlatımı, Vakalar, Makaleler, Haberler, Notlarım, Fırsatlarım
- [x] Üst çubukta çekmeceyi açan görünür bir menü düğmesi (yalnızca kaydırma hareketine bağlı kalınmaz)
- [x] Etiketler Türkçe: "Takip et" (İngilizce "FOLLOW" yerine), tüm metinler i18n anahtarlarından
- [x] Koyu tema (lacivert #0A192F tabanlı) tüm ekranlarda; kontrast ölçülür (metin en az 4,5:1)
- [x] Boş, yükleniyor, hata ve çevrimdışı hali her ekran için tanımlı
- [x] İlk açılış: dil, branş/bölüm seçimi; bölüm listesi sabit değil, arama kutusu ve "Listede yok, ekle" seçeneği (2 yıllık programlar dışarıda kalmaz)
- [x] Üst çubukta bölüm adı listelenmez; içerik türü çipleri kullanılır (Tümü, Takip, Vaka, Animasyon, Makale)
- [x] Tablet düzeni: ders notu ile 3D sahne yan yana
- [x] Tüm ekranlar için yazılı tarif: `design/referanslar/ekranlar.md`

## Mobil adımlar
- [ ] Telefon, dikey/yatay tablet ve web’de test; çentik (güvenli alan) ve klavye davranışı.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] 320 px genişlik ve %200 yazı boyutunda taşma yok
- [x] Ekran döndürmede durum korunur
- [x] Bilinmeyen dil en’e düşer
- [x] Çekmece menü ekran okuyucuyla ve klavyeyle açılıp kapanır
- [x] Vurgu rengi ve düğme metni iki temada da 4.5:1 kontrastı sağlar
- [x] Alt gezinme ve kart simgeleri 44x44 dokunma hedefine ulaşır

## Bitti ölçütü
Üç ekran boyutunda iki tema kontrast denetiminden geçer.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-01` etiketi, GitHub push
