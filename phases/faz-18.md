# Faz 18: Haber, fırsat ve bildirim akışı

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 17

## Yapılacaklar
- [ ] FINSIGHT adapter’ı (sözleşme netleşene dek mock)
- [ ] İçerik türleri: sağlık yenilikleri, burs, yurt dışı staj/konferans, yurt içi duyuru
- [ ] Saatlik tarama, tekrar ayıklama, kaynak ve tarih
- [ ] Sponsorlu etiket, bildirim tercihleri, takvime ekleme
- [ ] Branş filtresi; her haber ve fırsatta kaynak doğrulaması ve bağlantısı
- [ ] Menüde "Haberler" adıyla tek ekran: yurt dışı ve yurt içi haberler birlikte, ülke/kaynak/branş filtresiyle; "Fırsatlarım" ayrı bir menü maddesi olarak kalır
- [ ] Fırsatlarım: varsayılan "Tümü"; Burs/Staj/Konferans yalnızca kart etiketi, ekranı daraltan filtre çubuğu yok

## Mobil adımlar
- [ ] Push bildirim izni (Android 13+ ve iOS) ve takvim izni; reddedilince çalışma.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Aynı haber iki kez bildirilmez
- [ ] Saat dilimi ve yaz saati
- [ ] Geçmiş son başvuru tarihi
- [ ] İzin reddedilince uygulama çalışır
- [ ] Kaynağı doğrulanamayan haber yayınlanmaz

## Ayrıntılı kapsam
Doğrulanmış Haber ve Fırsat Akışı: Güncel bilimsel haberler, duyurular ve yurtdışı/akademik fırsat bildirimleri kaynak doğrulaması ve branş filtreleriyle sunulur.

## Bitti ölçütü
Sponsorlu içerik etiketsiz yayınlanamaz.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-18` etiketi, GitHub push
