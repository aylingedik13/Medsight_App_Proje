# Faz 22: Özel mesajlaşma (DM)

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 21

## Amaç
Kullanıcılar arasında güvenli, eğitim amaçlı özel mesajlaşma. Profildeki mektup simgesi çalışsın. MVP kapsamı korunur: yalnızca metin ve belirtilen güvenlik kurallarıyla medya paylaşımı.
## Başlamadan önce karar
- [x] Yaş kuralı: mesajlaşma yalnızca 18 yaşını onaylamış hesaplara açık olsun, reşit olmayanlar için DM kapalı kalsın. Bu karar docs/kararlar.md dosyasına yazılsın. Karar bu şekilde alınmazsa kullanıcıya sorulsun, Cursor kendi başına karar vermesin.

## Mesajlaşma
- [x] Profildeki mektup simgesi Mesajlar ekranını açsın: sohbet listesi, okunmamış sayısı, sohbet ekranı.
- [x] Yeni sohbet başlatma: yalnızca karşılıklı takipleşen kullanıcılar arasında veya karşı tarafın onayladığı mesaj isteği ile.
- [x] Metin mesajı ile birlikte fotoğraf, kamerayla çekim ve belge (PDF) paylaşımı. Instagram DM kutusu gibi: yazı alanının yanında kamera ve ek (galeri, dosya) düğmesi.
- [x] Medya özelliği `MESSAGES_MEDIA_ENABLED` bayrağıyla açılıp kapatılsın. Kapalıyken yalnızca metin çalışsın.
- [x] Fotoğraf ve belge önce karantinaya alınsın, tarama geçmeden karşı tarafa gösterilmesin. Pazar yeri fotoğraf güvenlik hattı (tür doğrulama, EXIF silme, fail-closed tarama) aynen kullanılsın.
- [x] İzin akışı pazar yeri ile aynı: sistem fotoğraf seçicisi, tüm galeri izni isteme. Kamera izni gerekirse önce kısa açıklama, reddedilirse nazik mesaj ve "Ayarlara git" düğmesi.
- [x] İzinli dosya türleri: JPEG, PNG, WebP ve PDF. Çalıştırılabilir dosya, arşiv ve bilinmeyen türler yasak. Boyut sınırı 8 MB, günlük medya gönderme sınırı olsun.
- [x] Bağlantı önizlemesi kapalı olsun. Bağlantılar uyarı ile açılsın ("Dış bağlantı açılıyor").
- [x] İlk sohbet ve mesaj isteği aşamasında medya gönderilemesin. Medya yalnızca karşılıklı onaylanmış sohbette.
- [x] Mesaj gönderme, mesaj silme (kendi tarafından), sohbeti sessize alma.
- [x] Çevrimdışı veya yavaş ağda gönderilen mesaj taslakta kalsın, bağlantı gelince gönderilsin veya "gönderilemedi, tekrar dene" göstersin.
- [x] Gerçek zamanlı iletim yöntemi seçilsin (örneğin WebSocket veya düzenli yoklama) ve docs/kararlar.md dosyasına gerekçesiyle yazılsın.
- [x] Reşit olmayan kullanıcılar için medya paylaşımı yetişkin kullanıcılardan engellensin.
- [x] Mesaj gönderme, okundu bilgisi, mesaj silme (kendi tarafından), sohbeti sessize alma.
- [x] Mesaj istekleri klasörü: tanımadığın kişiden gelen mesaj ayrı yerde bekler, kabul edilmeden sohbet açılmaz.
- [x] "Kısıtla" seçeneği: engellemeden hafif, bildirim yok, mesajlar istek klasöründe kalır.
- [x] Bir mesaja yanıt verirken (alıntı) göster.
- [x] Okundu ve "yazıyor" bilgisi, kullanıcı ayarlardan kapatabilsin.
- [x] MEDSIGHT içeriği paylaşma: Sigi kaynağı, makale, ders notu, vaka veya 3D model sohbete kart olarak gönderilsin. Yalnızca kaynak kartı ve bağlantı gider, lisans ve telif kuralları geçerli.
- [x] İlk mesajda kısa güvenlik ipucu: kişisel bilgi, kart ve IBAN paylaşma.
- [ ] Alınan fotoğraf ve PDF sohbetten kullanıcının kendi galerisine veya Dosyalar uygulamasına kaydedilebilsin. Kaydetme yalnızca kullanıcı dokununca olsun ("Kaydet" düğmesi). iPhone'da yalnızca "fotoğraf ekleme" izni istensin, galerinin tamamını okuma izni istenmesin. İlk kaydetmede kısa uyarı: "Hasta kimliği içeren görselleri cihazına kaydetme."

## Güvenlik ve koruma
- [x] Engelle ve şikâyet et sohbet içinden çalışsın. Engellenen kullanıcı mesaj atamasın.
- [x] Reşit olmayanların korunması: yetişkin ile reşit olmayan arasında yabancı mesajlaşması engellensin. Yaş onayı sunucuda tutulan bilgiye göre.
- [x] Hız sınırı: kısa sürede çok mesaj ve çok sayıda yeni kişiye mesaj isteği engellensin (spam).
- [x] Taciz, tehdit, dolandırıcılık ve kişisel bilgi toplama (kart, IBAN, kimlik) için içerik denetimi. Şüpheli içerik şikâyet kuyruğuna düşsün.
- [x] Tanı ve tedavi tavsiyesi uyarısı: "MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz. Bu sohbette tıbbi tavsiye verilmez." sohbet başında gösterilsin.
- [x] Pazar yeri ilan mesajlaşması ile bu özel mesajlaşma ayrı kalsın, karışmasın.
- [x] Hasta gizliliği uyarısı: medya paylaşırken "Hasta, kimlik veya kişisel sağlık bilgisi içeren görsel paylaşmayın" uyarısı gösterilsin. Yüz, kimlik, hasta adı, protokol numarası şüphesinde gönderim durdurulsun.
- [x] Uygunsuz görsel taraması: çıplaklık, şiddet ve kişisel bilgi şüphesi fail-closed. Belirsiz görsel gönderilmez, şikâyet kuyruğuna ve insan incelemesine gider.
- [x] Alıcı gelen medyayı tek dokunuşla şikâyet edebilsin ve engelleyebilsin.
- [x] Yönetici şikâyet incelemesi: yalnızca şikâyet edilen mesaj ve medya yöneticiye görünür, tüm sohbetler okunmaz. Tekrar eden istismarda hesap kısıtlanabilsin.
- [x] Yeni hesaplara sınır: yeni açılan hesap kısa sürede çok kişiye mesaj isteği atamasın.
- [x] Şikâyet nedeni seçilebilsin: taciz, dolandırıcılık, uygunsuz görsel, kişisel bilgi, diğer.
- [x] Yöneticinin şikâyet edilen sohbete her erişimi denetim kaydına yazılsın (kim, ne zaman, hangi şikâyet için). Kayıtta takma kimlik kullanılsın.
- [x] Mesajlaşma ücretsiz planda da açık olsun, Pro kotasına bağlı olmasın.

## Gizlilik
- [x] Mesajlar sunucuda şifreli saklansın. Saklama süresi ve silme kuralı belirlensin (KVKK).
- [x] Kullanıcı hesabını silerse mesajların durumu net olsun.
- [x] Mesaj bildirimleri ayrı bir ayar olsun, mesaj içeriği bildirimde varsayılan olarak gizli olsun.
- [x] Konum kullanılmasın.

## Mobil adımlar
- [x] Expo web ve iOS/Android'de sohbet listesi, mesaj isteği, mesaj ekranı ve medya ekleme akışı.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi.
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu.
- [ ] EAS preview derlemesi açıldı.

## Uç durum testleri
- [x] Karşı taraf onaylamadan mesaj ve medya gönderilemez.
- [x] Engellenen kullanıcı mesaj atamaz.
- [x] Reşit olmayan ve yetişkin kullanıcılar arasında yabancı iletişim engellenir.
- [x] Hız sınırı aşımı engellenir.
- [x] Şikâyet edilen konuşma şikâyet kuyruğuna düşer.
- [x] Yasaklı dosya türleri ve 8 MB sınırı aşımı reddedilir.
- [x] Medya taraması başarısız olunca fail-closed davranır.

## Bitti ölçütü
Kullanıcılar yalnızca izin verilen iletişim ilişkileri içinde metin paylaşabilir; medya açık güvenlik hattından geçer; şüpheli içerik insan incelemesine düşer.

## Kapanış
- [ ] Testler yerelde ve CI'da geçti
- [x] Gerçek canlı bildirim, gerçek içerik denetim servisi ve hukukçu onayı canlıya çıkmadan önce yapılacak. Bu fazda sahte (mock) servis kullanılsın.
- [x] Yerel test: API ve Expo web ile mesajlaşma akışı elle denenebilir olsun, test adımları kısaca yazılsın.
- [ ] CI yeşil: lint, typecheck, test ve secret scan geçsin.
- [x] `docs/kararlar.md` dosyasına mesajlaşma kuralları için kısa karar satırı eklensin.
- [x] Dokümantasyon kapanışı: README veya ilgili docs dosyasında mesajlaşma ve güvenlik kuralları özetlensin.
- [ ] Commit, `faz-22` etiketi, GitHub push

Yerel deneme: API ve Expo web açıkken iki 18+ hesapla mesaj isteği gönderilir, kabul edilir, metin yazılır. Medya bayrağı kapalıyken kamera ve ek düğmesi uyarı verir. Yönetici incelemesi webde 2FA açık admin ile Ayarlar’dan açılır.
