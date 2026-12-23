# Faz 01: Tasarım sistemi ve adaptif kabuk

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 00

## Yapılacaklar
- [ ] Tema token’ları (aydınlık/karanlık), temel bileşenler
- [ ] Telefon/dikey tablette alt gezinme, geniş ekranda yan panel
- [ ] tr/en sözlük ve en geri dönüşü; yükleniyor/boş/hata/çevrimdışı bileşenleri
- [ ] Gezinme yapısı `design/referanslar/mobil-ekran-duzeni.md` dosyasına göre kurulur: sol çekmece menü, alt gezinme, üst çubuk
- [ ] Çekmece menüsü maddeleri: Kataloglar, Ders Notları, 3D Ders Anlatımı, Vakalar, Makaleler, Haberler, Notlarım, Fırsatlarım
- [ ] Üst çubukta çekmeceyi açan görünür bir menü düğmesi (yalnızca kaydırma hareketine bağlı kalınmaz)
- [ ] Etiketler Türkçe: "Takip et" (İngilizce "FOLLOW" yerine), tüm metinler i18n anahtarlarından
- [ ] Koyu tema (lacivert #0A192F tabanlı) tüm ekranlarda; kontrast ölçülür (metin en az 4,5:1)
- [ ] Boş, yükleniyor, hata ve çevrimdışı hali her ekran için tanımlı
- [ ] İlk açılış: dil, branş/bölüm seçimi; bölüm listesi sabit değil, arama kutusu ve "Listede yok, ekle" seçeneği (2 yıllık programlar dışarıda kalmaz)
- [ ] Üst çubukta bölüm adı listelenmez; içerik türü çipleri kullanılır (Tümü, Takip, Vaka, Animasyon, Makale)
- [ ] Tablet düzeni: ders notu ile 3D sahne yan yana
- [ ] Tüm ekranlar için yazılı tarif: `design/referanslar/ekranlar.md`

## Mobil adımlar
- [ ] Telefon, dikey/yatay tablet ve web’de test; çentik (güvenli alan) ve klavye davranışı.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] 320 px genişlik ve %200 yazı boyutunda taşma yok
- [ ] Ekran döndürmede durum korunur
- [ ] Bilinmeyen dil en’e düşer
- [ ] Çekmece menü ekran okuyucuyla ve klavyeyle açılıp kapanır
- [ ] Vurgu rengi ve düğme metni iki temada da 4.5:1 kontrastı sağlar
- [ ] Alt gezinme ve kart simgeleri 44x44 dokunma hedefine ulaşır

## Bitti ölçütü
Üç ekran boyutunda iki tema kontrast denetiminden geçer.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-01` etiketi, GitHub push
