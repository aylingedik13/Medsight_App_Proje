# Faz 21: Entegrasyon ve yayın

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 20

## Yapılacaklar
- [ ] Güvenlik, erişilebilirlik ve performans denetimi
- [ ] Aydınlatma metni, açık rıza, kullanım koşulları (hukukçu onaylı)
- [ ] Uygulama içi abonelik, yedekleme ve geri yükleme tatbikatı, izleme
- [ ] EAS derlemeleri ve mağaza kontrol listesi
- [ ] Uçtan uca testler, mobil ve tarayıcı performansı, kademeli yayın
- [ ] Maliyet: canlı sağlayıcı panellerinde tavan ve uyarılar ayarlı; harcama göstergesi çalışıyor
- [ ] Maliyet felaket testi: bot saldırısı ve döngü senaryosunda tavan ve kill switch devreye girer

## Mobil adımlar
- [ ] EAS Build, TestFlight ve Google dahili test, mağaza kontrol listesi.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Yedekten geri dönüş
- [ ] Abonelik iptali/iadesi
- [ ] Eski istemci sürümü
- [ ] Tavanı aşan harcama simülasyonunda ücretli özellikler kapanır

## Ayrıntılı kapsam
Tam Entegrasyon, Performans ve Yayın Hazırlığı: Tüm modüllerin uçtan uca testleri, mobil/tarayıcı performansı, çevrimdışı/hata senaryoları ve kademeli yayın hazırlığı tamamlanır.

## Bu faza eklenen maddeler
Hata/Çevrimdışı Dayanıklılık ve Veri Şeması Sürümleme
Bu faz, uygulamanın internet kesintilerinde veya gelecekteki güncellemelerde veri kaybı yaşatmadan kararlı çalışmasını sağlar.
[ ] Çevrimdışı (Offline) ve Bağlantı Kopması Yönetimi: İnternet bağlantısı koptuğunda veya sunucuya ulaşılamadığında kullanıcıya boş ekran ya da teknik hata kodu yerine sade, anlaşılır bir uyarı bandı ve "Tekrar Dene" butonu gösterilir.
[ ] Zaman Aşımı (Timeout) ve Taslak Koruma: Yavaş ağlarda istek zaman aşımına uğrarsa kullanıcının yazdığı vaka yorumu, not, ilan açıklaması veya mesaj kaybolmadan yerel taslak olarak korunur ve bağlantı geldiğinde gönderilmeye hazır tutulur.
[ ] Önbellekten Okuma Modu: Bağlantı yokken daha önce görüntülenmiş ders notları, slayt özetleri ve kayıtlı çalışma materyalleri yerel önbellekten salt okunur biçimde açılmaya devam eder.
[ ] Veri Şeması Sürümleme (Schema Versioning): Vaka (data/cases/), ders notu, slayt özeti ve referans kayıtlarının JSON/veritabanı yapısında schema_version (örneğin "1.0", "1.1") alanı zorunlu tutulur.
[ ] Geriye Dönük Uyumluluk ve Veri Göçü (Migration): İleride vaka veya not şemalarına yeni alanlar eklendiğinde eski kayıtlar ve kullanıcı taslakları bozulmadan okunur; şema değişiklikleri için geriye dönük uyumlu dönüşüm (migration) kuralları ve varsayılan değerler tanımlanır.


## Bitti ölçütü
Açık kritik bulgu yoktur.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-21` etiketi, GitHub push

## Ek: Burs verenler (Fırsatlarım içinde)
- [ ] Fırsatlarım ekranında "Burs verenler" bölümü ekle.
- [ ] Doğrulanmış kurum kartı: kurum adı, kısa tanım, başvuru koşulları, resmî sayfa bağlantısı.
- [ ] Başvuru kurumun kendi sitesinde yapılır. Uygulama öğrenci bilgisi toplamaz, öğrenci profili oluşturmaz.
- [ ] Doğrulanmamış kurum yayınlanmaz. Sponsorlu içerik etiketsiz çıkmaz. Mevcut Fırsatlarım kuralları geçerli.
- [ ] Bağış toplama, para aracılığı ve ödeme yok. Yalnızca resmî kurum sayfasına bağlantı verilebilir.
- [ ] Başlangıçta sahte (mock) kurum kataloğu kullan. Gerçek kurum listesi sonra eklenecek.
- [ ] Tasarımdaki Fırsatlarım ekranına uy, "Tümü" varsayılanı ve süzgeçsiz yapı korunsun.
