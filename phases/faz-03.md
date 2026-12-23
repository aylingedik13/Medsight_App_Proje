# Faz 03: Güvenlik ve gizlilik altyapısı

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 02

## Yapılacaklar
- [ ] PII servisi: metin kuralları (TCKN, telefon, protokol no), OCR ve yüz tespiti adapter’ı
- [ ] Append-only denetim kaydı (güncelleme/silme veritabanında engelli)
- [ ] Hız sınırı, Pro bayrakları ve kota servisi (sunucuda)
- [ ] Dosya yükleme hattı: karantina, tür/boyut, EXIF temizliği
- [ ] İçerik engeli: küfür, argo, şiddet ve müstehcen içerik (metin ve görsel)
- [ ] Lisans ve kaynak kontrolü: kaynağı veya lisansı belli olmayan içerik yayınlanmaz
- [ ] Maliyet servisi: ücretli her çağrı (model, web araması, embedding, OCR, SMS) tek sarmalayıcıdan geçer ve kullanım kaydına yazılır (kullanıcı takma kimlikle, sayı ve tür)
- [ ] Kullanıcı başına günlük ve aylık kota; küresel aylık bütçe tavanı
- [ ] Tavanın %50, %80 ve %100’ünde sana (yönetici) bildirim; %100’de ücretli özellikler otomatik kapanır (kill switch), havuz ve notlar gibi ücretsiz özellikler çalışmaya devam eder
- [ ] Anormal kullanım tespiti ve hız sınırı (tek kullanıcı, tek IP, tek cihaz)

## Mobil adımlar
- [ ] Kamera/galeri izni; yüklemeden önce cihazda küçültme ve EXIF temizliği.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] OCR servisi çökünce yayın engellenir
- [ ] Döndürülmüş veya bulanık görsel
- [ ] Eşzamanlı isteklerle kota aşılamaz
- [ ] Denetim kaydında UPDATE/DELETE reddedilir
- [ ] Yazım oyunlarıyla küfür ve argo (Türkçe karakter, boşluk, rakam)
- [ ] Lisanssız içerik kapıdan geçemez
- [ ] Tavan dolunca ücretli çağrılar reddedilir ve kullanıcıya anlaşılır mesaj gösterilir
- [ ] Aynı anda çok sayıda istekle kota aşılamaz
- [ ] Döngüye giren veya bot kaynaklı istek patlaması durdurulur

## Ayrıntılı kapsam
Temel Mimari, Güvenlik ve Veri Gizliliği (PII): Şema versiyonlama (schema_version), kişisel/hasta verisi (PII) yasağı, lisans/kaynak kontrolü, hata/çevrimdışı dayanıklılığı ve küfür/argo/şiddet/müstehcen içerik engeli kurulur.

## Bitti ölçütü
Sonraki her modülün kullanacağı tek yayın kapısı hazırdır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-03` etiketi, GitHub push
