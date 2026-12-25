# Faz 03: Güvenlik ve gizlilik altyapısı

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 02

## Yapılacaklar
- [x] PII servisi: metin kuralları (TCKN, telefon, protokol no), OCR ve yüz tespiti adapter’ı
- [x] Append-only denetim kaydı (güncelleme/silme veritabanında engelli)
- [x] Hız sınırı, Pro bayrakları ve kota servisi (sunucuda)
- [x] Dosya yükleme hattı: karantina, tür/boyut, EXIF temizliği
- [x] İçerik engeli: küfür, argo, şiddet ve müstehcen içerik (metin ve görsel)
- [x] Lisans ve kaynak kontrolü: kaynağı veya lisansı belli olmayan içerik yayınlanmaz
- [x] Maliyet servisi: ücretli her çağrı (model, web araması, embedding, OCR, SMS) tek sarmalayıcıdan geçer ve kullanım kaydına yazılır (kullanıcı takma kimlikle, sayı ve tür)
- [x] Kullanıcı başına günlük ve aylık kota; küresel aylık bütçe tavanı
- [x] Tavanın %50, %80 ve %100’ünde sana (yönetici) bildirim; %100’de ücretli özellikler otomatik kapanır (kill switch), havuz ve notlar gibi ücretsiz özellikler çalışmaya devam eder
- [x] Anormal kullanım tespiti ve hız sınırı (tek kullanıcı, tek IP, tek cihaz)

## Mobil adımlar
- [x] Kamera/galeri izni; yüklemeden önce cihazda küçültme ve EXIF temizliği.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] OCR servisi çökünce yayın engellenir
- [x] Döndürülmüş veya bulanık görsel
- [x] Eşzamanlı isteklerle kota aşılamaz
- [x] Denetim kaydında UPDATE/DELETE reddedilir
- [x] Yazım oyunlarıyla küfür ve argo (Türkçe karakter, boşluk, rakam)
- [x] Lisanssız içerik kapıdan geçemez
- [x] Tavan dolunca ücretli çağrılar reddedilir ve kullanıcıya anlaşılır mesaj gösterilir
- [x] Aynı anda çok sayıda istekle kota aşılamaz
- [x] Döngüye giren veya bot kaynaklı istek patlaması durdurulur

## Ayrıntılı kapsam
Temel Mimari, Güvenlik ve Veri Gizliliği (PII): Şema versiyonlama (schema_version), kişisel/hasta verisi (PII) yasağı, lisans/kaynak kontrolü, hata/çevrimdışı dayanıklılığı ve küfür/argo/şiddet/müstehcen içerik engeli kurulur.

## Bitti ölçütü
Sonraki her modülün kullanacağı tek yayın kapısı hazırdır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-03` etiketi, GitHub push
