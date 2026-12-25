# Faz 04: Çevrimdışı dayanıklılık, notlar ve şifreli kasa

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 03

## Yapılacaklar
- [x] Hızlı yapıştır panosu, sabitleme, arama
- [x] Mobilde AES-256 şifreli kasa; anahtar SecureStore’da
- [x] Ekran görüntüsü engeli (desteklenen platformlarda)
- [x] Çakışmaya dayanıklı senkron; hesap silinince kasa temizliği
- [x] Bağlantı koptuğunda sade uyarı bandı ve "Tekrar Dene" (boş ekran veya teknik hata kodu yok)
- [x] Zaman aşımında yazılanın yerel taslak olarak korunması (şifreli), bağlantı gelince gönderime hazır tutulması
- [x] Bağlantı yokken önceden açılmış not ve özetlerin salt okunur önbellekten açılması
- [x] Şema göçü (migration): yeni alan eklenince eski kayıt ve taslaklar bozulmaz, varsayılan değerler tanımlı

## Mobil adımlar
- [ ] Uçak modu testi; SecureStore anahtarı; ekran görüntüsü engeli iOS ve Android’de ayrı denenir.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Uçak modunda yazıp sonra eşitleme
- [x] İki cihazda aynı notu düzenleme
- [x] Anahtar kaybı
- [x] Silinen hesap başka cihazda sonradan açılınca kasa silinir
- [x] Taslak cihazda düz metin durmaz
- [x] Eski şemalı kayıt yeni sürümde açılır

## Ayrıntılı kapsam
Tam Entegrasyon, Performans ve Yayın Hazırlığı: Tüm modüllerin uçtan uca testleri, mobil/tarayıcı performansı, çevrimdışı/hata senaryoları ve kademeli yayın hazırlığı tamamlanır.

## Bu faza eklenen maddeler
Hata/Çevrimdışı Dayanıklılık ve Veri Şeması Sürümleme
Bu faz, uygulamanın internet kesintilerinde veya gelecekteki güncellemelerde veri kaybı yaşatmadan kararlı çalışmasını sağlar.
[x] Çevrimdışı (Offline) ve Bağlantı Kopması Yönetimi: İnternet bağlantısı koptuğunda veya sunucuya ulaşılamadığında kullanıcıya boş ekran ya da teknik hata kodu yerine sade, anlaşılır bir uyarı bandı ve "Tekrar Dene" butonu gösterilir.
[x] Zaman Aşımı (Timeout) ve Taslak Koruma: Yavaş ağlarda istek zaman aşımına uğrarsa kullanıcının yazdığı vaka yorumu, not, ilan açıklaması veya mesaj kaybolmadan yerel taslak olarak korunur ve bağlantı geldiğinde gönderilmeye hazır tutulur.
[x] Önbellekten Okuma Modu: Bağlantı yokken daha önce görüntülenmiş ders notları, slayt özetleri ve kayıtlı çalışma materyalleri yerel önbellekten salt okunur biçimde açılmaya devam eder.
[x] Veri Şeması Sürümleme (Schema Versioning): Vaka (data/cases/), ders notu, slayt özeti ve referans kayıtlarının JSON/veritabanı yapısında schema_version (örneğin "1.0", "1.1") alanı zorunlu tutulur.
[x] Geriye Dönük Uyumluluk ve Veri Göçü (Migration): İleride vaka veya not şemalarına yeni alanlar eklendiğinde eski kayıtlar ve kullanıcı taslakları bozulmadan okunur; şema değişiklikleri için geriye dönük uyumlu dönüşüm (migration) kuralları ve varsayılan değerler tanımlanır.


## Bitti ölçütü
Depoda düz metin not bulunmadığı testle gösterilir.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-04` etiketi, GitHub push
