# Açık konular: metinde netleşmesi gereken noktalar

| Konu | Sorun | Plandaki varsayım |
|---|---|---|
| Saatlik öz-denetim | Bir modelin kendini taraması doğruluğu garanti etmez. | Saatlik iş; kaynak bağlantısı, geri çekilme (retraction) ve tarih kontrolü yapar, şüpheliyi işaretler. Klinik içerik insan onayı ister. "Yanlış bilgiyi önler" diye tanıtılmaz. |
| PII filtresi | OCR yüz tanımaz; filtre her kimliği yakalayamaz. | OCR + yüz tespiti + metin kuralları + şikâyet; belirsizse engelle. |
| Ekran görüntüsü koruması | Web'de mümkün değil, mobilde de tam değil. | Mobilde en iyi çaba; web'de çevrimdışı kasa yok. |
| "DRM kasa" | AES-256 şifreleme DRM değildir. | Cihazda şifreli kasa olarak tanımlanır. |
| 2D-to-3D | Tek görselden gerçek derinlik ve anatomik doğruluk çıkmaz. | "Yaklaşık görselleştirme" etiketiyle deneysel. |
| Denetim kaydı ve silme | Değiştirilemez kayıt, silme hakkıyla çelişebilir. | Kayıtta takma kimlik; saklama süresi hukukçuyla belirlenir. |
| Mevzuat | KVKK/GDPR; klinik destek özelliği tıbbi cihaz sayılabilir. | Yayından önce hukuk ve tıbbi cihaz görüşü alınır. |
| Mağaza kuralları | Kullanıcı içeriği, abonelik ve hesap silme koşulları var. | Şikâyet, engelleme, uygulama içi satın alma planlandı. |
| Telif | Ders slaytları ve 3D atlas modelleri lisanslı olabilir. | Yalnızca lisanslı modeller; yüklenen slayt kullanıcıya özel kalır. |
| FINSIGHT radarı | API, veri sahibi ve biçim tanımsız. | **Sizden bilgi gerekiyor.** O zamana kadar sahte adapter. |
| Pro kotaları | Sayılar ve fiyat yok. | Yapılandırmadan okunur. |
| Kapsam | Tek sürüm için çok geniş. | MVP: Faz 00-06. |
| 18 yaş altı | Uygulama genel meraklılara açık; yaş sınırı tanımsız. | **Karar gerekiyor.** Faz 02'den önce yaş sınırı veya ebeveyn onayı belirlenir. |
| Yurt dışına veri aktarımı | Dış AI/OCR servisi kişisel veriyi yurt dışında işleyebilir. | Sağlayıcı seçilmeden önce KVKK için hukukçuya danışılır. |
| Branşlar | Katalog artık veri dosyasındadır; ilk sürümde hangilerinin `aktif` kalacağı ürün kararıdır. | Yönetici pasife alabilir. Vaka şablonları (Faz 09) açık kalan kimliklere göre yazılır. |
| Bilgi havuzuna sohbetten kayıt | Sohbetten gelen bilgi yanlış veya kişisel veri içerebilir. | Otomatik onay yok; yalnızca insan onayı. |
| Diş hekimliği | Ortak havuz şemasında `dentistry` branşı geçiyor, ama planda dört branş var. | **Karar gerekiyor.** İlk sürümdeki branşlara dahil mi? |
| DergiPark ve benzeri sitelerin kullanım koşulları | Makale lisansları dergiden dergiye değişir, üst veri alımı tam metin saklama izni anlamına gelmez. | Toplu alımdan önce her kaynağın kullanım koşulları ve lisansı kontrol edilir; hukukçu görüşü alınır. |
| Ticari kullanım | Uygulama ücretli (Pro) olursa CC BY-NC gibi lisanslı kaynaklar kullanılamaz. | **Karar gerekiyor.** Pro planlı mı çıkılacak? Faz 09 lisans süzgeci buna göre. |
| Arama sağlayıcısı | Google Custom Search yeni müşterilere kapalı; 1 Ocak 2027’de kapanır. | Brave Search API seçildi; canlı anahtar ve panel tavanı olmadan mock kalır. Pro web kotası hâlâ açıktır. |
| Yabancı kaynak lisansları | WHO, CDC, NIH ve benzeri kurumların içerik lisansları kaynak kaynağa değişir. | Her kaynak için lisans ayrıca doğrulanır. |
| "Kataloglar" menüsü | Ne içerdiği tanımsız. | **Karar gerekiyor.** 3D model kataloğu mu, konu kataloğu mu? |
| Sigi girişi | Referans tasarımda asistanın ekranı veya düğmesi yok. | **Karar gerekiyor.** Alt gezinmede mi, yüzen düğme mi, arama sekmesinin içinde mi? |
| Karanlık tema rengi | Planda lacivert, referansta siyaha yakın. | **Karar gerekiyor.** |
| Mesajlaşma | Üst çubukta mesaj simgesi var; mesajlaşma yalnızca pazar yerinde planlıydı. | Kullanıcılar arası özel mesajlaşma isteniyorsa moderasyon, engelleme ve kayıt kuralları eklenir. |
| Referanstaki yüz fotoğrafları | Klasör kuralı yüz içeren görsele izin vermiyor. | Görselin yüzleri kapatılmış kopyası eklenir veya yazılı tarif yeterli sayılır. |
| Video | Referans akışta video var; depolama ve moderasyon maliyeti büyük. | İlk sürümde görselle başlamak önerilir. |
| Mesajlaşma ileri özellikleri | Grup sohbeti ve çalışma grupları, sesli mesaj, emoji tepkisi, hikâyeye yanıt, mesajlarda arama, kaybolan mesajlar ve uçtan uca şifreleme MVP'de yok. | Faz 22 sonrası ayrı karar. Her biri için moderasyon, saklama ve KVKK kuralları ayrıca değerlendirilir. |
| DM medya tarama sağlayıcısı | Zararlı yazılım ve uygunsuz görsel taraması için gerçek sağlayıcı seçilmedi. | Faz 22'de sahte (mock) tarayıcı kullanılır. Canlı sağlayıcı, KVKK ve panel tavanı sonraki iştir. |
| 3D çizimin modele bağlanması | Sade sürümde çizim yakalanmış görüntünün üstündedir; model dönünce çizim model noktasına yapışmaz. | Sonraki iş: çizim veya not iğnesini modelin bir noktasına bağlamak. Kullanıcı kendi modelini yükleme ve çizimi paylaşma da bu fazda yoktur. |
| 3D notlarda çevrimdışı çalışma | Faz 23 sade sürüm çevrimiçi oturumdadır. Telefonda şifreli 3D not, internet yokken listeleme, otomatik gönderim, web taslak sınırı ve iki yerde değişen not kuralı sonraki iştir. | `MODEL_SKETCH_OFFLINE_ENABLED` varsayılan kapalıdır. Sonraki iş: bayrağı açıp 3D notları çevrimdışı kasaya almak, eşitlemek ve çakışma kuralını kullanıcıya göstermek. |
