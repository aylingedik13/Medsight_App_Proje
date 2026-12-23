# Faz 19: İkinci el pazar yeri ve indirim tarayıcı

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 18

## Yapılacaklar
- [ ] Kitap/ekipman ilanı ve mesajlaşma
- [ ] Faz 10 çalışan araçlarından panoya bağlantı
- [ ] Yasaklı ürün denetimi (ilaç, sarf, atık, ruhsatsız cihaz, korsan PDF) + insan incelemesi
- [ ] IBAN/buluşma uyarısı, append-only kayıt
- [ ] Yalnızca whitelist mağazalarda sıfır ürün indirimi
- [ ] Zorunlu ürün durumu etiketi: Sıfır/Hiç Kullanılmamış, Yeni Gibi, Az Kullanılmış, Yıpranmış/İşaretlenmiş; eksik parça ve çizik/not durumu ayrıca belirtilir
- [ ] İlan ve mesajlaşmada güvenlik kontrol listesi: kart/IBAN paylaşma, ön ödeme/kapora riski, yüz yüze teslimde kampüs veya kamuya açık alan

## Mobil adımlar
- [ ] Mesajlaşma, dış bağlantıda uyarı; konum kullanılmaz.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Yazım oyunlarıyla yasaklı ürün
- [ ] Whitelist dışı yönlendirme ve alan adı taklidi
- [ ] 18 yaş altı ve dolandırıcılık şikâyeti
- [ ] Durum etiketsiz ilan yayınlanamaz

## Ayrıntılı kapsam
Güvenli İkinci El Pazar Yeri: Öğrenciler arası kitap/ekipman paylaşım/satış akışı, ilan kontrolü, gizlilik sınırları ve güvenli iletişim/işlem adımları kurgulanır.

## Bu faza eklenen maddeler
Ek: Çalışma Odaklı Oturum Özeti
[ ] Günlük Çalışma ve Odak Özeti Ekranı: Kullanıcının o gün/oturumda kaç vaka çözdüğünü, ortalama yıldız/doğruluk durumunu, en çok pratik yaptığı konuları ve tekrarladığı notları/kontrol kartlarını tek bakışta gösteren sade bir çalışma özeti kartı sunulur.

## Bitti ölçütü
Yasaklı ürün test setindeki hiçbir ilan yayınlanamaz.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-19` etiketi, GitHub push
