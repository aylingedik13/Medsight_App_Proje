# Faz 22: Özel mesajlaşma (DM)

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 21

## Amaç
Kullanıcılar arasında güvenli, eğitim amaçlı özel mesajlaşma. Profildeki mektup simgesi çalışsın. MVP kapsamı korunur: yalnızca metin ve belirtilen güvenlik kurallarıyla medya paylaşımı.
## Başlamadan önce karar
- [ ] Yaş kuralı: mesajlaşma yalnızca 18 yaşını onaylamış hesaplara açık olsun, reşit olmayanlar için DM kapalı kalsın. Bu karar docs/kararlar.md dosyasına yazılsın. Karar bu şekilde alınmazsa kullanıcıya sorulsun, Cursor kendi başına karar vermesin.

## Mesajlaşma
- [ ] Profildeki mektup simgesi Mesajlar ekranını açsın: sohbet listesi, okunmamış sayısı, sohbet ekranı.
- [ ] Yeni sohbet başlatma: yalnızca karşılıklı takipleşen kullanıcılar arasında veya karşı tarafın onayladığı mesaj isteği ile.
- [ ] Metin mesajı ile birlikte fotoğraf, kamerayla çekim ve belge (PDF) paylaşımı. Instagram DM kutusu gibi: yazı alanının yanında kamera ve ek (galeri, dosya) düğmesi.
- [ ] Medya özelliği `MESSAGES_MEDIA_ENABLED` bayrağıyla açılıp kapatılsın. Kapalıyken yalnızca metin çalışsın.
- [ ] Fotoğraf ve belge önce karantinaya alınsın, tarama geçmeden karşı tarafa gösterilmesin. Pazar yeri fotoğraf güvenlik hattı (tür doğrulama, EXIF silme, fail-closed tarama) aynen kullanılsın.
- [ ] İzin akışı pazar yeri ile aynı: sistem fotoğraf seçicisi, tüm galeri izni isteme. Kamera izni gerekirse önce kısa açıklama, reddedilirse nazik mesaj ve "Ayarlara git" düğmesi.
- [ ] İzinli dosya türleri: JPEG, PNG, WebP ve PDF. Çalıştırılabilir dosya, arşiv ve bilinmeyen türler yasak. Boyut sınırı 8 MB, günlük medya gönderme sınırı olsun.
- [ ] Bağlantı önizlemesi kapalı olsun. Bağlantılar uyarı ile açılsın ("Dış bağlantı açılıyor").
- [ ] İlk sohbet ve mesaj isteği aşamasında medya gönderilemesin. Medya yalnızca karşılıklı onaylanmış sohbette.
- [ ] Mesaj gönderme, mesaj silme (kendi tarafından), sohbeti sessize alma.
- [ ] Çevrimdışı veya yavaş ağda gönderilen mesaj taslakta kalsın, bağlantı gelince gönderilsin veya "gönderilemedi, tekrar dene" göstersin.
- [ ] Gerçek zamanlı iletim yöntemi seçilsin (örneğin WebSocket veya düzenli yoklama) ve docs/kararlar.md dosyasına gerekçesiyle yazılsın.
- [ ] Reşit olmayan kullanıcılar için medya paylaşımı yetişkin kullanıcılardan engellensin.
- [ ] Mesaj gönderme, okundu bilgisi, mesaj silme (kendi tarafından), sohbeti sessize alma.
- [ ] Mesaj istekleri klasörü: tanımadığın kişiden gelen mesaj ayrı yerde bekler, kabul edilmeden sohbet açılmaz.
- [ ] "Kısıtla" seçeneği: engellemeden hafif, bildirim yok, mesajlar istek klasöründe kalır.
- [ ] Bir mesaja yanıt verirken (alıntı) göster.
- [ ] Okundu ve "yazıyor" bilgisi, kullanıcı ayarlardan kapatabilsin.
- [ ] MEDSIGHT içeriği paylaşma: Sigi kaynağı, makale, ders notu, vaka veya 3D model sohbete kart olarak gönderilsin. Yalnızca kaynak kartı ve bağlantı gider, lisans ve telif kuralları geçerli.
- [ ] İlk mesajda kısa güvenlik ipucu: kişisel bilgi, kart ve IBAN paylaşma.
- [ ] Alınan fotoğraf ve PDF sohbetten kullanıcının kendi galerisine veya Dosyalar uygulamasına kaydedilebilsin. Kaydetme yalnızca kullanıcı dokununca olsun ("Kaydet" düğmesi). iPhone'da yalnızca "fotoğraf ekleme" izni istensin, galerinin tamamını okuma izni istenmesin. İlk kaydetmede kısa uyarı: "Hasta kimliği içeren görselleri cihazına kaydetme."

## Güvenlik ve koruma
- [ ] Engelle ve şikâyet et sohbet içinden çalışsın. Engellenen kullanıcı mesaj atamasın.
- [ ] Reşit olmayanların korunması: yetişkin ile reşit olmayan arasında yabancı mesajlaşması engellensin. Yaş onayı sunucuda tutulan bilgiye göre.
- [ ] Hız sınırı: kısa sürede çok mesaj ve çok sayıda yeni kişiye mesaj isteği engellensin (spam).
- [ ] Taciz, tehdit, dolandırıcılık ve kişisel bilgi toplama (kart, IBAN, kimlik) için içerik denetimi. Şüpheli içerik şikâyet kuyruğuna düşsün.
- [ ] Tanı ve tedavi tavsiyesi uyarısı: "MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz. Bu sohbette tıbbi tavsiye verilmez." sohbet başında gösterilsin.
- [ ] Pazar yeri ilan mesajlaşması ile bu özel mesajlaşma ayrı kalsın, karışmasın.
- [ ] Hasta gizliliği uyarısı: medya paylaşırken "Hasta, kimlik veya kişisel sağlık bilgisi içeren görsel paylaşmayın" uyarısı gösterilsin. Yüz, kimlik, hasta adı, protokol numarası şüphesinde gönderim durdurulsun.
- [ ] Uygunsuz görsel taraması: çıplaklık, şiddet ve kişisel bilgi şüphesi fail-closed. Belirsiz görsel gönderilmez, şikâyet kuyruğuna ve insan incelemesine gider.
- [ ] Alıcı gelen medyayı tek dokunuşla şikâyet edebilsin ve engelleyebilsin.
- [ ] Yönetici şikâyet incelemesi: yalnızca şikâyet edilen mesaj ve medya yöneticiye görünür, tüm sohbetler okunmaz. Tekrar eden istismarda hesap kısıtlanabilsin.
- [ ] Yeni hesaplara sınır: yeni açılan hesap kısa sürede çok kişiye mesaj isteği atamasın.
- [ ] Şikâyet nedeni seçilebilsin: taciz, dolandırıcılık, uygunsuz görsel, kişisel bilgi, diğer.
- [ ] Yöneticinin şikâyet edilen sohbete her erişimi denetim kaydına yazılsın (kim, ne zaman, hangi şikâyet için). Kayıtta takma kimlik kullanılsın.
- [ ] Mesajlaşma ücretsiz planda da açık olsun, Pro kotasına bağlı olmasın.

## Gizlilik
- [ ] Mesajlar sunucuda şifreli saklansın. Saklama süresi ve silme kuralı belirlensin (KVKK).
- [ ] Kullanıcı hesabını silerse mesajların durumu net olsun.
- [ ] Mesaj bildirimleri ayrı bir ayar olsun, mesaj içeriği bildirimde varsayılan olarak gizli olsun.
- [ ] Konum kullanılmasın.

## Mobil adımlar
- [ ] Expo web ve iOS/Android'de sohbet listesi, mesaj isteği, mesaj ekranı ve medya ekleme akışı.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi.
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu.
- [ ] EAS preview derlemesi açıldı.

## Uç durum testleri
- [ ] Karşı taraf onaylamadan mesaj ve medya gönderilemez.
- [ ] Engellenen kullanıcı mesaj atamaz.
- [ ] Reşit olmayan ve yetişkin kullanıcılar arasında yabancı iletişim engellenir.
- [ ] Hız sınırı aşımı engellenir.
- [ ] Şikâyet edilen konuşma şikâyet kuyruğuna düşer.
- [ ] Yasaklı dosya türleri ve 8 MB sınırı aşımı reddedilir.
- [ ] Medya taraması başarısız olunca fail-closed davranır.

## Bitti ölçütü
Kullanıcılar yalnızca izin verilen iletişim ilişkileri içinde metin paylaşabilir; medya açık güvenlik hattından geçer; şüpheli içerik insan incelemesine düşer.

## Kapanış
- [ ] Testler yerelde ve CI'da geçti
- [ ] Gerçek canlı bildirim, gerçek içerik denetim servisi ve hukukçu onayı canlıya çıkmadan önce yapılacak. Bu fazda sahte (mock) servis kullanılsın.
- [ ] Yerel test: API ve Expo web ile mesajlaşma akışı elle denenebilir olsun, test adımları kısaca yazılsın.
- [ ] CI yeşil: lint, typecheck, test ve secret scan geçsin.
- [ ] `docs/kararlar.md` dosyasına mesajlaşma kuralları için kısa karar satırı eklensin.
- [ ] Dokümantasyon kapanışı: README veya ilgili docs dosyasında mesajlaşma ve güvenlik kuralları özetlensin.
- [ ] Commit, `faz-22` etiketi, GitHub push

