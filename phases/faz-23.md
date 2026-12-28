# Faz 23: 3D model üzerinde çizim ve not alma

## Amaç

- 3D modeli döndürme ve yakınlaştırma (telefonda parmakla, web'de fareyle).
- 3D model üzerinde görüntüyü yakalama ve üzerine çizim ve yazı notu ekleme.
- Çizim ve notların Notlarım içinde kayıt altına alınması, yeniden açılması ve silinmesi.
- `assets/models/nih-ornek/` içindeki bitki hücresi NIH 3D örnek modelinin lisanslı ve kaynaklı olarak kullanılması.

## Başlamadan önce karar

## Başlamadan önce karar

Cursor, kod yazmadan önce kullanıcıya şunu sorar ve cevabı docs/kararlar.md dosyasına yazar:
- Sade sürüm: görüntü yakalanır, üstüne çizim ve yazı notu eklenir. Çizim modele bağlı değildir.
- Gelişmiş sürüm: çizim veya not iğnesi modelin bir noktasına bağlanır.
Öneri: önce sade sürüm. Gelişmiş sürüm seçilmezse docs/acik-konular.md dosyasına sonraki iş olarak yazılır.

## Çizim ve not

- [ ] - [ ] 3D model "sağa sola dön" düğmesiyle değil, kullanıcının sürüklemesiyle serbestçe istediği yöne çevrilir (telefonda parmakla, web'de fareyle).
- [ ] İki parmakla (web'de tekerlekle) büyütülüp küçültülebilir. Kullanıcı istediği bölgeye yakınlaşabilir.
- [ ] Sıfırla düğmesi modeli ilk konumuna getirir.
- [ ] "Not al" işlemi o anki görünümü yakalar ve düzenleme ekranına açar.
- [ ] Aynı modelden birden fazla not alınabilir; her "Not al" ayrı bir not olarak kaydedilir.
- [ ] Her notta başlık (kullanıcı yazabilir), tarih ve model adı saklanır.
- [ ] Notlarım içinde 3D notlar ayrı görünür (sekme veya filtre) ve modele göre gruplanabilir.
- [ ] Model ekranında "Bu modelin notları" listesi vardır; dokununca not açılır.
- [ ] Kayıtlı not düzenlenebilir (çizime devam, yazıyı değiştirme).
- [ ] Notlarda başlığa göre arama yapılabilir.
- [ ] Kullanıcı kendi isteğiyle çizili görüntüyü cihazına kaydedebilir; otomatik paylaşım yoktur.
- [ ] Bir model için not sayısı sınırı vardır (örneğin 50); sınıra gelince anlaşılır mesaj çıkar.
- [ ] Çizim araçları: kalem, silgi, renk, kalınlık, geri al, ileri al ve temizle.
- [ ] Yazı notu eklenebilir.
- [ ] Not kaydedilir ve Notlarım içinde listelenir.
- [ ] Kaydedilmiş not yeniden açılabilir.
- [ ] Kaydedilmiş not silinebilir.
- [ ] Ortak buton bileşenleri kullanılır; çift basma engellenir ve dokunma hedefleri en az 44 px olur.


## Model ve lisans

- [ ] Örnek model `assets/models/nih-ornek/` içindeki bitki hücresi NIH 3D modelidir.
- [ ] Model adı ekranda görünür.
- [ ] Kaynak olarak NIH 3D ekranda görünür.
- [ ] Lisans bilgisi ekranda görünür.
- [ ] Lisans veya kaynak doğrulanamıyorsa model açılmaz.
- [ ] Model dosyası yaklaşık 27 MB'dir. Web'de ve telefonda açılış süresi ölçülür; yavaşsa küçültme önerisi sunulur.
- [ ] GLB dosyasının Expo SDK 58 ile web ve telefonda açıldığı kontrol edilir ve sonuç raporda yazılır.

## Gizlilik ve güvenlik

- [ ] Çizim ve yazı notları yalnızca sahibine görünür.
- [ ] Çizim ve notlar otomatik paylaşılmaz.
- [ ] Hesap silindiğinde çizim ve notlar silinir.
- [ ] Not içeriği denetim kayıtlarına veya başkalarının sohbetlerine yazılmaz.
- [ ] Yükleme türü ve boyut sınırı doğrulanır.
- [ ] Kayıt boyutu, not sayısı ve çizim uzunluğu için uygulama sınırları belirlenir.

## Mobil adımlar

- [ ] Expo web, iOS ve Android'de model açma, döndürme ve yakınlaştırma akışı uygulanır.
- [ ] iOS ve Android gerçek cihazlarında küçük ve büyük ekranlarda denenir.
- [ ] Parmakla çizilirken model veya ekran kayması engellenir.
- [ ] Aydınlık ve koyu temada çizim araçları ve not metni okunabilir.
- [ ] %200 yazı boyutunda kontrol ve araç çubukları taşmaz.

## Uç durum testleri

- [ ] Model yüklenemezse anlaşılır hata gösterilir ve "Tekrar Dene" çalışır.
- [ ] Çıkış yapılınca ve hesap silinince cihazdaki 3D notlar silinir.
- [ ] Çok uzun çizim kabul edilen boyut sınırı içinde güvenli biçimde kaydedilir.
- [ ] Çok sayıda not sınırlarıyla kontrollü biçimde yönetilir.
- [ ] Hızlı geri al, ileri al, temizle ve tekrar kaydet işlemleri bozulmaya neden olmaz.
- [ ] Model lisansı veya kaynağı eksikse açılmaz.

## Bitti ölçütü

- [ ] Web'de model açılır, döndürülür, yakınlaştırılır ve durdurulur.
- [ ] Telefonda model açılır, döndürülür, yakınlaştırılır ve durdurulur.
- [ ] Not alınır, üzerine çizilir, yazı notu eklenir ve kaydedilir.
- [ ] Kaydedilen not Notlarım içinde görünür.
- [ ] Kaydedilen not yeniden açılır ve silinir.
- [ ] Koyu ve açık temada ekranlar okunur ve ortak buton bileşenleri kullanılır.
- [ ] Model adı, NIH 3D kaynak bilgisi ve lisans ekranda görünür.

## Sonraki iş

Çevrimdışı 3D not, web taslak sınırı ve iki yerde değişen not kuralı bu fazda yoktur. Maddeler `docs/acik-konular.md` içindedir.

## Kapanış

- [ ] Bu fazda kapsam dışı kalan kendi 3D modelini yükleme, modele çizim bağlama ve çizimi başkalarıyla paylaşma uygulanmaz.
- [ ] Testler, lint ve typecheck geçer.
- [ ] Kapanış raporu yazılır.
- [ ] Kullanıcı onayı beklenir.
- [ ] Onay, CI yeşili ve gerekli kayıtların tamamlanmasının ardından `faz-23` etiketi oluşturulabilir.
