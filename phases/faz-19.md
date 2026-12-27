# Faz 19: İkinci el pazar yeri ve indirim tarayıcı

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 18

## Yapılacaklar
- [x] Kitap/ekipman ilanı ve mesajlaşma
- [x] Faz 10 çalışan araçlarından panoya bağlantı
- [x] Yasaklı ürün denetimi (ilaç, sarf, atık, ruhsatsız cihaz, korsan PDF) + insan incelemesi
- [x] IBAN/buluşma uyarısı, append-only kayıt
- [x] Yalnızca whitelist mağazalarda sıfır ürün indirimi
- [x] Zorunlu ürün durumu etiketi: Sıfır/Hiç Kullanılmamış, Yeni Gibi, Az Kullanılmış, Yıpranmış/İşaretlenmiş; eksik parça ve çizik/not durumu ayrıca belirtilir
- [x] İlan ve mesajlaşmada güvenlik kontrol listesi: kart/IBAN paylaşma, ön ödeme/kapora riski, yüz yüze teslimde kampüs veya kamuya açık alan

## Mobil adımlar
- [x] Mesajlaşma, dış bağlantıda uyarı; konum kullanılmaz.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Yazım oyunlarıyla yasaklı ürün
- [x] Whitelist dışı yönlendirme ve alan adı taklidi
- [x] 18 yaş altı ve dolandırıcılık şikâyeti
- [x] Durum etiketsiz ilan yayınlanamaz

## Ayrıntılı kapsam
Güvenli İkinci El Pazar Yeri: Öğrenciler arası kitap/ekipman paylaşım/satış akışı, ilan kontrolü, gizlilik sınırları ve güvenli iletişim/işlem adımları kurgulanır.

## Bu faza eklenen maddeler
Ek: Çalışma Odaklı Oturum Özeti
[x] Günlük Çalışma ve Odak Özeti Ekranı: Kullanıcının o gün/oturumda kaç vaka çözdüğünü, ortalama yıldız/doğruluk durumunu, en çok pratik yaptığı konuları ve tekrarladığı notları/kontrol kartlarını tek bakışta gösteren sade bir çalışma özeti kartı sunulur.

## Bitti ölçütü
Yasaklı ürün test setindeki hiçbir ilan yayınlanamaz.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-19` etiketi, GitHub push

## Ek: Pazar yeri fiyat ve fotoğraf

### Fiyat
- [ ] İlan formuna fiyat alanı ekle (TL).
- [ ] "Ücretsiz / bağış" seçeneği olsun.
- [ ] Sayı kontrolü yap: negatif, aşırı büyük ve boş değer olmasın.
- [ ] Fiyat ilan kartında ve ilan ayrıntısında görünsün.
- [ ] Uygulama içinde ödeme alma yok. Kart veya IBAN paylaşma uyarısı yerinde kalsın.

### Fotoğraf
- [ ] İlan başına 1-4 fotoğraf eklenebilsin. Fotoğrafsız ilan da verilebilsin.
- [ ] Fotoğraf önce karantinaya alınsın, tarama geçmeden yayınlanmasın.
- [ ] Yalnızca JPEG, PNG, WebP. Boyut sınırı 8 MB. Tür, dosya imzasından doğrulansın.
- [ ] EXIF bilgisi (konum, cihaz) silinsin.
- [ ] Yüz, kimlik, ad, öğrenci no, adres, plaka, telefon şüphesi varsa yayın yok (fail-closed).
- [ ] Uygunsuz görsel veya belirsiz tarama sonucunda yayın dursun, şüpheli ilan insan incelemesine gitsin. Gerekçede yalnızca kategori söylensin.
- [ ] Yerelde sahte (mock) depo ve sahte tarama kullanılsın. Canlı depo ve gerçek tarama adapter arkasında kalsın.
- [ ] Özellik MARKETPLACE_PHOTOS_ENABLED bayrağıyla açılıp kapatılabilsin. Kapalıyken fotoğraf alanı görünmesin.
- [ ] Günlük yükleme sınırı ve tarama maliyet tahmini olsun, mevcut maliyet tavanına bağlansın.

### Fotoğraf izinleri
- [ ] Sistemin fotoğraf seçicisi kullanılsın
- [ ] "Galeriden seç" ve "Kamerayla çek" seçenekleri olsun.
- [ ] İzin istemeden önce kısa açıklama gösterilsin: "Yalnızca seçtiğin fotoğraf ilana eklenir, galerin okunmaz."
- [ ] İzin reddedilirse hata verilmesin: nazik mesaj, "Ayarlara git" düğmesi ve fotoğrafsız ilan seçeneği çıksın.
- [ ] Sınırlı erişim (yalnızca seçili fotoğraflar) durumunda da çalışsın.
- [ ] Web'de (localhost) normal dosya seçici açılsın.
- [ ] İzin durumları için test eklensin (verildi, reddedildi, sınırlı).

### Karar
- [ ] docs/kararlar.md dosyasına karar satırı eklensin: pazar yeri fotoğrafı bayrakla yönetilir; gerçek tarama servisi ve avukat görüşü canlıya çıkmadan önce yapılacak.
