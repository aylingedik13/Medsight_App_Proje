[Uploading MEDSIGHT.md…]()

# MEDSIGHT — Mobil Uygulama Tanıtımı ve Mimari Dokümantasyonu

## Yönetici Özeti

**MEDSIGHT**, tıp, hemşirelik, ebelik, paramedik ve ilgili sağlık disiplinlerinde öğrenen öğrenciler ile çalışan profesyoneller için tasarlanmış çok dilli bir mobil eğitim ve mesleki iletişim platformudur.

Uygulama; oyunlaştırılmış vaka simülasyonları, etkileşimli 3D ders modelleri, kültürel klinik iletişim rehberleri, küresel hastane bilgileri, bilimsel literatür, akademik pazar, sosyal ağ özellikleri ve bağlamsal yapay zeka asistanı **Sigi**'yi tek bir ekosistemde birleştirir.

---

## 1. Ürün Vizyonu

MEDSIGHT'ın amacı sağlık eğitimindeki teorik bilginin pasif bilgi aktarımından çıkıp; vaka, mekanizma, görselleştirme ve bilimsel literatür arasındaki bağları kuran etkileşimli bir öğrenme deneyimine dönüşmesini sağlamaktır.

### 1.1 Temel Çift Yönlü Öğrenme Döngüsü

#### Dersten Vakaya

1. Kullanıcı 3D anatomik model veya animasyonlu ders görüntüler.
2. Model üzerinde yapıları, katmanları ve mekanizmaları inceler.
3. Vaka senaryosuna geçerek fiziksel bulguları ve hasta diyaloğunu gözlemler.
4. Klinik bulgular ile ders içeriğindeki mekanizmayı ilişkilendirir.
5. Ayrışıcı düşünme defterinde olasılıkları değerlendirir.
6. Müdahalelere göre değişen vaka sonuçlarını takip eder.

#### Vakadan Derse ve Literatüre

1. Kullanıcı vaka bulgularını inceler.
2. Topluluk yorumlarını ve tartışmaları okur.
3. Sistem, ilgili makale okuyucuya yönlendirme yapar.
4. Konuyla ilişkili 3D anatomik modeller açılır.
5. Animasyonlu mekanizma anlatımı izlenir.
6. Klinik ilişki, görsel kanıt ve akademik kaynak birlikte değerlendirilir.

---

## 2. Hedef Kitle

- Tıp, hemşirelik, ebelik ve paramedik öğrencileri
- Lisansüstü sağlık bilimleri öğrencileri
- Sağlık bilimleri eğitimcileri
- Doktor, hemşire, ebe ve diğer klinik profesyoneller
- Değişim, staj veya yurt dışında çalışma hedefleyen öğrenciler
- Araştırmaya ve bilimsel literatüre erişmek isteyen kullanıcılar
- İkinci el eğitim kaynağı veya tıbbi ekipman dayanışması arayanlar

---

## 3. Görsel Kimlik ve Kullanıcı Deneyimi

### 3.1 Renk Sistemi

- Ana renk: Lacivert
- Yardımcı renk: Beyaz
- Koyu tema desteği
- Erişilebilir kontrast oranları
- Klinik ve bilimsel güvenilirliği yansıtan sade tipografi
- Kritik bulgular için renk körlüğüne uygun işaretleme
- Yüksek okunabilirlikte akademik içerik düzeni

### 3.2 Ana Ekran

Ana ekranda X benzeri akıcı bir topluluk akışı bulunur:

- Sağlık bölümü filtreleri
- İçerik türü filtreleri
- Yeni paylaşım oluşturma
- Yeni vaka oluşturma
- Hızlı bildirim erişimi
- Birebir mesajlaşma
- Profil ve hesap yönetimi
- Vaka, ders, makale ve 3D sahne kartları
- Etiket ve kullanıcı önerileri
- Takip edilen topluluklar ve uzman hesapları

### 3.3 Sol Açılır Menü

Sol açılır kontrol paneli modüler çalışma araçlarına tek dokunuşla erişim sağlar:

1. 3D Ders Stüdyosu
2. Kültürel Klinik İletişim
3. Küresel Hastane Rehberi
4. İnteraktif Vaka Simülasyonları
5. Akademik Kitap ve Ekipman Pazarı
6. Fırsatlar Radarı
7. Çalışma ve Klinik Çizelgesi
8. DRM Korumalı “Notlarım” Kasası
9. Sigi Genel Asistanı

Her modülün bağlamsal yapay zeka yardımcıları bulunabilir. Tüm modüllere ortak bağlam sağlayan ana asistan Sigi'dir.

---

## 4. Temel Modüller

### 4.1 3D Ders Stüdyosu

#### Bulut Tabanlı 3D İçerik

- 3D modeller talep üzerine buluttan yüklenir.
- Cihazda yalnızca gerekli modeller önbelleğe alınır.
- Sık kullanılan içerikler akıllı önbellekleme ile saklanır.
- Düşük bağlantıda düşük ayrıntılı alternatifler sunulur.
- Ders, sistem, organ ve mikroskobik yapı kategorileri ayrılır.

#### Katmanlı Görselleştirme

- Anatomik yapıların katmanlara ayrılması
- İç kesit görüntüleme
- Oynat, duraklat, ileri ve geri animasyon kontrolleri
- Görünürlük ve opaklık ayarı
- Sıcak nokta işaretleri
- Klinik mekanizma açıklamaları
- Diseksiyon adımlarının modüler görüntülenmesi

#### 3D Not Alma ve İşaretleme

- Dokunmatik ekranda ok çizme
- Tablet kalemi ile ince etiketleme
- Kişisel ders notları ekleme
- 3D koordinatlara sabitlenmiş işaretler
- Model döndürülürken işaretlerin yapıya bağlı kalması
- Kişisel ışık, kamera açısı ve katman ayarlarını kaydetme

#### Çok Kanallı 2D'den 3D'ye Dönüşüm

Kullanıcı:

- Uygulama kamerasıyla ders tahtası veya materyal fotoğraflayabilir.
- Galeriden görsel seçebilir.
- PDF veya sunum yükleyebilir.
- İçeriği yapay zeka ile özetleyebilir.
- İlgili 3B çalışma sahnesi üretebilir.
- Model üzerindeki notları kişisel çalışma paketiyle kaydedebilir.

PDF ve görseller orijinal telifli içerik olarak saklanmaz. Kişisel çalışma notları ve oluşturulan soyut çalışma sahneleri izinlere uygun şekilde işlenir.

#### Metinden 3D Üretim

- Kullanıcı doğal dilde istek oluşturur.
- Sistem bilimsel parametreleri doğrular.
- Anatomik ve mikroskobik yapı üretimi yapılır.
- Oluşturulan model kaynak ve güvenlik kontrollerinden geçirilir.
- Şüpheli veya kesinliği yüksek olmayan anatomik varsayımlar işaretlenir.

#### Uygulama İçi Makale Okuyucu

- Vaka, ders veya organ adına göre makale arama
- Kişisel makale koleksiyonları
- Alıntı çıkarma
- Makale özetleme
- Kritik okuma soruları
- Makale ve ders kartlarını toplulukla paylaşma
- Kaynak ve yayın doğruluğu göstergeleri

### 4.2 Kültürel Klinik İletişim ve Küresel Hastane Rehberi

#### Ülke ve Bölge Rehberi

- Ülkeye göre hasta iletişim kuralları
- Hastane organizasyon yapıları
- Hasta-hekim hiyerarşisi
- İletişim dili ve formalite seviyesi
- Aile katılımı kuralları
- Mahremiyet ve onam süreçleri
- Reddedilen ve kabul edilen tıbbi yaklaşımlar
- Dini ve kültürel hassasiyetler
- Yerel etik komiteler ve prosedürler

#### Yerel Semptom ve Halk Deyimleri Sözlüğü

Kullanıcı bir semptom için şunları görebilir:

- Yerel halk ifadesi
- Gerçek anlamı
- Olası klinik karşılığı
- Yanlış çeviri riski
- Sorulması gereken açıklayıcı sorular
- İlgili kültürel bağlam

#### Kültürel Vaka Simülasyonları

- Sesli veya yazılı anamnez
- Hastane kabul senaryoları
- Hasta diyaloğu
- Hekim-hasta rol dağılımı
- Düzeltici geri bildirim
- Kültür koduna uygun hastayla etkileşim
- Kötü haber verme pratikleri
- Gizlilik ihlali risklerinin simülasyonu

#### Yerel Hastane Jargonu

- Ülkeye özel kısaltmalar
- Vizit düzenleri
- Vaka sunumu formatları
- Birim ve servis adları
- İletişim protokolleri
- Servisler arası yönlendirme
- Dosya formatları
- Acil durum iletişim dili

### 4.3 İnteraktif Vaka Simülasyonları

#### Senaryo Türleri

- Çok aşamalı vaka senaryoları
- Tıp ve hemşirelik disiplinlerine özel senaryolar
- Ebe ve paramedik vakaları
- Dinamik durum değişikliği
- Çoklu karakter seçimi
- Muayene ve konuşma etkileşimleri
- Göz, deri, solunum, nörolojik ve hareket bulguları
- Ayırıcı tanı düşünme

#### Bulgu–Mekanizma–Makale Köprüsü

Bir fiziksel bulgu seçildiğinde:

1. Görsel veya 3D bulgu açılır.
2. Altındaki mekanizma açıklanır.
3. İlgili anatomik model gösterilir.
4. Animasyonlu ders adımı başlatılır.
5. Vaka konusuna göre makale listesi açılır.
6. Kullanıcıya araştırma soruları sunulur.

#### Ayrışıcı Düşünme Defteri

- Olasılıkların kaydedilmesi
- Destekleyici ve çürüten kanıtların düzenlenmesi
- Risk ve aciliyet değerlendirmesi
- Alternatif mekanizmaların karşılaştırılması
- Müdahale öncesi ve sonrası tahminler
- Durumun zaman içinde değişimine göre yeniden değerlendirme

#### Kişisel Vaka Analizi

Anonimleştirilmiş kullanıcı vakası:

- Yasal kimlik belirteçlerinden arındırılır.
- Ana bulgular çıkarılır.
- Mekanizma önerileri oluşturulur.
- İlgili bilimsel literatür önerilir.
- Benzer eğitim senaryoları üretilir.
- Sistem kesin tanı veya tedavi yerine eğitim odaklı muhakeme sunar.

### 4.4 Akademik Kitap ve Ekipman Pazarı

#### İçerik Kategorileri

- TUS, DUS ve diğer sınav kaynakları
- İkinci el ders kitapları
- Ücretsiz bağış kitapları
- Kitap takası
- Stetoskop
- Tansiyon aleti
- Otoskop
- Oftalmoskop
- Refleks çekici
- Cerrahi eğitim setleri
- Üniforma ve klinik kıyafetler
- İndirimli akademik yayınlar

#### İlan Güvenliği

- Kullanıcı doğrulama
- İlan geçmiş kontrolü
- Sahte veya yanıltıcı ilan raporlama
- Reçeteli ilaçların engellenmesi
- Yasal olarak kontrol edilen klinik sarf malzemelerinin engellenmesi
- Satıcı puanlama
- Şüpheli ödeme akışlarının engellenmesi
- Günlük kampanya linki doğrulama
- Süresi dolan ürünlerin otomatik temizlenmesi

#### Fırsat Karşılaştırma

Kullanıcı aynı ekranda şunları görebilir:

- İkinci el fiyatı
- Sıfır ürün fiyatı
- Öğrenci indirimi
- Nakliye ve vergiler
- Garanti durumu
- Kampanya bitiş tarihi
- Toplam maliyet
- Sigi'nin uygun alternatif önerisi

### 4.5 Sigi — Uzman Bilim İnsanı Yapay Zeka Asistanı

#### Temel Davranışlar

Sigi:

- Kullanıcının eğitim seviyesine göre açıklama yapar.
- Kullanıcının açık olduğu modülü anlar.
- Kaynaklı ve kanıta dayalı yönlendirme yapar.
- Kesin tanı koymaz.
- Gerçek tedavi emri vermez.
- Klinik protokolleri yerine geçmez.
- Bilimsel belirsizlikleri açıkça belirtir.
- Kullanıcının eleştirel muhakeme sürecini destekler.

#### Bağlam Farkındalığı

Sigi, kullanıcı şu sayfalardayken ilgili bağlamı algılar:

- 3D Ders Stüdyosu
- Kültürel Klinik Rehber
- Vaka Simülasyonu
- Makale Okuyucu
- Ekipman Pazarı
- Fırsatlar Radarı
- Çalışma Çizelgesi
- Notlarım Kasası

#### Sesli Komutlar

- “3D modeli döndür”
- “Solunum katmanlarını gizle”
- “Vaka özetini kaydet”
- “Bir sonraki soruyu aç”
- “Uygun makaleleri listele”
- “Bu ifadenin kültürel karşılığı nedir?”
- “Çizelgemdeki nöbeti göster”

#### Bilimsel Sınırlar

Sigi'nin yanıtları:

- Eğitim amaçlıdır.
- Yerel protokollere uyum sağlamakla birlikte o protokolü değiştirmeyi hedeflemez.
- Gerçek acil durumlarda gerekli olan profesyonel yardımın yerini tutmaz.
- Doğrulanmış kaynaklardan yararlanır ve belirsizlikleri gösterir.

### 4.6 Sosyal Ağ

#### Profil

- Profil fotoğrafı
- Sağlık bölümü
- Unvan
- Eğitim seviyesi
- Konuşulan diller
- Biyografi
- İlgili konu etiketleri
- Takipçi ve takip edilen hesaplar
- Akademik paylaşım geçmişi
- Kullanıcı doğrulama durumu

#### Etkileşim

- Fotoğraf paylaşımı
- Makale bağlantısı paylaşımı
- Ders kartı paylaşımı
- Vaka paylaşımı
- İç içe yorum zincirleri
- Kullanıcı etiketleme
- Konu etiketleme
- Beğeni ve kaydetme
- Bildirim merkezi
- Birebir mesajlaşma

#### Moderasyon

- Taciz raporu
- Yanıltıcı tıbbi bilgi raporu
- Spam engelleme
- Kullanıcı engelleme ve sessize alma
- Zararlı içerik otomatik kontrolü
- İnsan moderasyon kuyruğu
- İhlal geçmişi ve tekrar eden ihlalin kısıtlanması
- Şikayetli içerik için bekletme

### 4.7 Fırsatlar Radarı

#### Takip Edilen Fırsatlar

- Uluslararası stajlar
- Değişim programları
- Araştırma bursları
- Kongreler
- Klinik rotasyonlar
- Profesyonel sertifikalar
- Sınav tarihleri
- Akademik açık pozisyonlar
- Gönüllü araştırma fırsatları

#### Kullanıcı Deneyimi

- Ülke filtresi
- Bölüm filtresi
- Tarih filtresi
- Uzaktan/yerinde seçimi
- Dil gereksinimi
- Burs durumu
- Başvuru son tarihi
- Sigi ile kişiselleştirilmiş öneriler

### 4.8 DRM Korumalı Notlarım Kasası

#### Paketlenen İçerik

- 3D katman ayarları
- Kamera açısı
- Çizilen oklar
- Etiketler
- PDF özetleri
- Ders notları
- Vaka defteri
- Mekanizma açıklamaları
- Makale koleksiyonları

Scene State Memory sistemi, kullanıcı paketi açtığında sahneyi aynı katman, açı ve not düzeninde yeniden oluşturur.

#### Çevrimdışı Özellikler

- Şifreli cihaz deposu
- İnternet olmadan not erişimi
- Yerel anahtar yönetimi
- Otomatik senkronizasyon
- Telifli içeriğin dışa aktarılmasının engellenmesi
- Süresi dolmuş abonelikte kapsamlı kilitleme
- Silme ve anahtar geri alma akışı

---

## 5. Güvenlik ve Mahremiyet Mimarisi

### 5.1 Hasta Verisi Koruması

Yasaklanan veya kontrol edilen bilgiler:

- Ad ve soyad
- Kimlik numarası
- Hastane dosya numarası
- Kesin doğum tarihi
- Kesin olay tarihi ve saati
- Hastane adı
- Doktor veya çalışan kimliği
- Tıbbi kayıtları doğrudan ilişkilendirebilen detaylar
- Tanımlayıcı klinik fotoğraflar
- Yüz, dövme, dikiş veya kişiye ait nesneler içeren görseller

### 5.2 Paylaşım Öncesi Kontroller

- Otomatik kimlik belirleyici tarama
- Görsel üzerinde yüz ve metin maskeleme önerisi
- Kullanıcıya açık red veya maskeleme seçeneği
- Yüklemeden önce anonimleştirme onayı
- Kesin tanı veya tedavi ifadesinin uyarılması
- Gerçek hasta bakımına ilişkin talimatlarda sınır belirten uyarı

### 5.3 Pazar Yeri Güvenliği

- İlan doğrulama
- Sahte ilan raporlama
- Satıcı puanlama
- Yaş ve kullanıcı doğrulama kontrolleri
- Reçeteli ilaç ve kısıtlı sarf malzemelerinin engellenmesi
- Eğitim dışı kritik klinik cihazların denetlenmesi
- Ödeme ve dolandırıcılık koruması

### 5.4 Hesap Güvenliği

- Güçlü kimlik doğrulama
- Çok faktörlü oturum açma
- Refresh/access token ayrımı
- Şüpheli oturum bildirimleri
- Yeni cihaz doğrulama
- Oturum iptal etme
- Hesap silme akışı
- Rol ve bölüm bazlı yetkilendirme
- Otomatik oturum süresi sınırı
- Cihaz çıkış yönetimi

### 5.5 Mesajlaşma Güvenliği

- Spam koruması
- İstenmeyen iletişim engelleme
- Kullanıcı engelleme
- Mesajları geçici sessize alma
- Uygunsuz içerik raporlama
- Şifreli iletişim
- Silinmiş mesaj politikası
- İhlal içeren mesajların moderasyon incelemesi

### 5.6 Veri Koruma

- Depolama sırasında şifreleme
- Uçtan uca mesaj şifreleme
- Gizli yapılandırmaların kaynak kontrolünden ayrılması
- Kullanıcı veri silme ve dışa aktarma hakları
- İzin tabanlı veri işleme
- Mesaj ve not verilerinin saklama süresi yönetimi
- Düzenli yedekleme ve kurtarma
- Anahtar rotasyonu

### 5.7 Bilimsel Güvenlik

- Kesin klinik tedavi önerisinden kaçınma
- Yerel protokol ve acil durum uyarıları
- İnsani ve klinik kararların yerine geçmeme
- Tıbbi bilgi için kaynak gösterimi
- Belirsizliklerin açık ifade edilmesi
- Oyunlaştırma ile gerçek hasta bakımının karıştırılmaması

### 5.8 Kod Deposu Güvenliği

- API anahtarlarını kaynak koduna dahil etmeme
- Bağlantı URL'lerini ve kimlik bilgilerini gizleme
- `.env.example` kullanma
- Gizli bilgi yöneticisi kullanma
- CI/CD ortam değişkeni ayrımı
- Bağımlılık ve imza doğrulama
- Güvenlik taraması
- API anahtarları için düzenli rotasyon
- Gizli dosya tarama sistemleri

---

## 6. Sürdürülebilirlik ve İş Modeli

### 6.1 Ücretsiz Katman

- Sosyal akış
- Topluluk tartışmaları
- Temel vaka simülasyonları
- Standart hazır 3D modeller
- Temel ders içerikleri
- Temel sesli gezinme
- Akademik pazar ilanları
- Günlük indirim taraması
- Temel profil ve mesajlaşma

### 6.2 MEDSIGHT Pro

- Metinden anında 3D üretim
- Kamera, galeri ve PDF dönüşümü
- Gelişmiş kişisel vaka analizi
- Benzer vaka simülasyonu üretimi
- Gelişmiş sesli stüdyo kontrolü
- Sınırsız çevrimdışı not kasası
- Gelişmiş 3D model depolama
- Gelişmiş makale koleksiyonları
- Kültürel klinik rehber ayrıntıları
- Reklam kaldırma
- Öncelikli bulut işleme

---

## 7. Teknik Mimari Önerisi

### 7.1 Mobil Katman

- Platformlar arası mobil uygulama
- Yerel 3D materyal desteği
- Çevrimdışı veri deposu
- Şifreli güvenli depolama
- Sesli komut kayıt ve oynatma
- Kamera ve galeri entegrasyonu
- Bildirim merkezi
- PDF görüntüleme
- 3D model render motoru

### 7.2 Backend

- API Gateway
- Kimlik ve oturum yönetimi
- Kullanıcı ve profil servisi
- Sosyal akış servisi
- Vaka simülasyon motoru
- 3D asset yönetimi
- Dosya depolama
- Makale indeksleme
- Pazar yeri ve ilan servisi
- Kampanya tarama sistemi
- Fırsat ve reklam yöneticisi
- Bildirim sistemi
- Moderasyon ve raporlama
- Yapay zeka orkestrasyon katmanı
- DRM ve not kasası servisi
- Denetim kayıtları ve güvenlik izleme

### 7.3 3D ve Çoklu Ortam Katmanı

- Asset CDN dağıtımı
- 3D model sıkıştırma
- Bulut tabanlı ön işleme
- Mesh optimizasyonu
- Düşük, orta ve yüksek detay seviyeleri
- Animasyon paketleri
- Kamera ve katman durumu senkronizasyonu
- Çevrimdışı önbellek
- 3D koordinat bazlı işaret sistemi
- Web ve mobil üçüncü taraf 3D render araçlarıyla uyumluluk

### 7.4 Yapay Zeka Katmanı

- Konuşma ve metin modeli
- Bilimsel RAG sistemi
- Makale indeksleme ve bilgi getirme
- 3D üretim pipeline'ı
- Görüntü analizi
- PDF ve OCR dönüşümü
- Hasta anonimleştirme modeli
- Moderasyon modeli
- Sesli asistan kontrol motoru
- Bağlamsal oturum belleği
- Kullanıcı eğitim seviyesine göre cevap uyarlama
- Kaynak doğrulama ve alıntılama

### 7.5 Veri Katmanı

- Kullanıcı verileri
- Klinik eğitim vakaları
- 3D asset meta verileri
- Makaleler ve referanslar
- Sosyal gönderiler
- Mesajlaşma
- Pazar ilanları
- Kampanya bağlantıları
- Fırsatlar
- Çalışma planları
- DRM paketleri
- Raporlama kayıtları
- Denetim izi

---

## 8. Ürün İlkeleri

1. **Görseli teorikle birleştir.**
2. **Vaka ile literatürü tek akışta bağla.**
3. **Anatomiyi somutlaştır ama kesin tanıya dönüşme.**
4. **Kültürel bağlama önem ver.**
5. **Kullanıcı gizliliğini varsayılan olarak koru.**
6. **Kaynak ve kanıt doğruluğunu görünür kıl.**
7. **Çevrimdışı deneyimi ana deneyimin uzantısı yap.**
8. **İşaret, çizim ve ışık ayarlarını model üzerinde hassas biçimde kaydet.**
9. **Yapay zekayı uzman rehber olarak konumlandır, sınırlarını açık tut.**
10. **Freemium özelliklerinde eğitim hakkını koru.**

---

## 9. Riskler ve Azaltma Stratejileri

| Risk | Azaltma |
|---|---|
| Yanlış klinik yönlendirme | Kaynaklı cevap, sınır uyarıları, insan doğrulaması |
| Hasta kimlik ifşası | Otomatik tarama, maskeleme, paylaşım onayı |
| Sahte pazar ilanları | Satıcı doğrulama, raporlama ve ödeme koruması |
| Telifli içerik ihlali | Asset lisanslama, DRM, yükleme kontrolü |
| Bulut maliyetleri | 3D sıkıştırma, önbellekleme ve detay seviyesi |
| Çok dilli hatalar | Yerel uzman incelemesi, terminoloji veritabanı |
| Çevrimdışı veri kaybı | Şifreli senkronizasyon ve kurtarma anahtarı |
| Moderasyon yükü | Otomatik tarama ve insan inceleme kuyruğu |
| Gerçek vaka ile oyunlaştırmanın karışması | Net içerik işaretleri ve acil durum uyarıları |

---

## 10. Geliştirme Aşamaları

### Aşama 1 — MVP

- Kullanıcı hesapları
- Sosyal akış
- Profil ve takip
- Yorum ve mesajlaşma
- Temel vaka kartları
- Hazır 3D model görüntüleme
- Makale koleksiyonları
- İlan pazarı
- Temel Sigi sohbeti
- Paylaşım öncesi gizlilik kontrolü

### Aşama 2 — Eğitim Genişletme

- Çok bölümlü vakalar
- 3D katman inceleme
- Animasyonlu dersler
- 3D not alma
- PDF/görsel dönüştürme
- Kültürel iletişim modülü
- Hastane rehberi
- Çevrimdışı not kasası

### Aşama 3 — Akıllı Platform

- Metinden 3D model üretimi
- Gelişmiş Sigi bağlam belleği
- Kişisel vaka simülasyonu
- Sesli 3D kontrol
- Otomatik fırsat tarama
- Otomatik kampanya tarama
- Gelişmiş moderasyon
- Kullanıcı profil doğrulama

### Aşama 4 — Uluslararası Ölçekleme

- Çoklu dil desteği
- Ülke bazlı klinik rehberler
- Yerel terminoloji doğrulama
- Uluslararası veri uyumluluğu
- Yurt dışı kayıt ve lisans uyumu
- Küresel fırsat veritabanı
- Yerel ödeme entegrasyonu
- Yerel hastane kültürü danışmanları
