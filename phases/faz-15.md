# Faz 15: İçerik paylaşımı ve moderasyon akışı

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 14

## Yapılacaklar
- [x] Aşağıdaki ayrıntılı kapsamdaki her madde

## Mobil adımlar
- [x] Tek dokunuşla şikâyet ve engelleme ekranları.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Kapsamdaki uç durumlar test edildi

## Ayrıntılı kapsam
İçerik Paylaşımı ve Moderasyon Akışı: Güvenli içerik paylaşımı, şikâyet/raporlama hattı, içerik ön taraması ve topluluk kurallarının uygulanması sağlanır.

## Bu faza eklenen maddeler
[x] İçerik Şikâyet ve Raporlama Akışı: Sosyal akış gönderileri, yorumlar, ilanlar ve kullanıcı profilleri için tek dokunuşla "Şikâyet Et" seçeneği sunulur. Şikâyet kategorileri net olarak tanımlanır (örneğin Spam/Dolandırıcılık, Kişisel Veri/PII İhlali, Yanıltıcı/Tehlikeli Sağlık Bilgisi, Taciz/Uygunsuz İçerik, Yasaklı Ürün).

[x] Kullanıcı Engelleme ve Sessize Alma: Kullanıcılar diğer hesapları engelleyebilir veya sessize alabilir; engellenen hesapların gönderileri, ilanları, yorumları ve mesajları engelleme yapan kullanıcıdan gizlenir.

[x] Moderasyon Kuyruğu ve İnceleme Süreci (Audit Log): Gelen şikâyetler zaman damgalı ve değiştirilemez (append-only) kayıtlarla moderasyon kuyruğuna düşer. Otomatik risk sinyalleri (örneğin yüksek şikâyet sayısı veya PII tespiti) taşıyan içerikler inceleme tamamlanana kadar geçici olarak gizlenebilir; verilen kararlar (onay, kaldırma, hesap uyarısı/kısıtlama) kayıt altına alınır.

Ek: Alım-Satım Durum ve Teslimat Netliği
[x] Standartlaştırılmış Ürün Durumu Seçimi: İkinci el kitap ve tıbbi araç gereç ilanlarında serbest metin yerine standart durum etiketleri (Sıfır / Hiç Kullanılmamış, Yeni Gibi, Az Kullanılmış, Yıpranmış / İşaretlenmiş) zorunlu tutulur; varsa eksik parça veya çizik/not durumu ayrıca belirtilir.
[x] Teslimat ve Buluşma Güvenliği Kontrol Listesi: İlan oluşturma ve alıcı-satıcı mesajlaşma ekranlarında standart bir güvenlik kontrol listesi gösterilir (örneğin kart/IBAN paylaşmama, ön ödeme/kapora riski uyarısı, yüz yüze teslimatlarda kampüs/kamuya açık güvenli alan seçimi).


## Bitti ölçütü
Yukarıdaki tüm maddeler testlerle doğrulanır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-15` etiketi, GitHub push
