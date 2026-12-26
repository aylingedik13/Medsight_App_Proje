# Faz 18: Haber, fırsat ve bildirim akışı

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 17

## Yapılacaklar
- [x] FINSIGHT adapter’ı (sözleşme netleşene dek mock)
- [x] İçerik türleri: sağlık yenilikleri, burs, yurt dışı staj/konferans, yurt içi duyuru
- [x] Saatlik tarama, tekrar ayıklama, kaynak ve tarih
- [x] Sponsorlu etiket, bildirim tercihleri, takvime ekleme
- [x] Branş filtresi; her haber ve fırsatta kaynak doğrulaması ve bağlantısı
- [x] Menüde "Haberler" adıyla tek ekran: yurt dışı ve yurt içi haberler birlikte, ülke/kaynak/branş filtresiyle; "Fırsatlarım" ayrı bir menü maddesi olarak kalır
- [x] Fırsatlarım: varsayılan "Tümü"; Burs/Staj/Konferans yalnızca kart etiketi, ekranı daraltan filtre çubuğu yok

## Mobil adımlar
- [x] Push bildirim izni (Android 13+ ve iOS) ve takvim izni; reddedilince çalışma.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Aynı haber iki kez bildirilmez
- [x] Saat dilimi ve yaz saati
- [x] Geçmiş son başvuru tarihi
- [x] İzin reddedilince uygulama çalışır
- [x] Kaynağı doğrulanamayan haber yayınlanmaz

## Ayrıntılı kapsam
Doğrulanmış Haber ve Fırsat Akışı: Güncel bilimsel haberler, duyurular ve yurtdışı/akademik fırsat bildirimleri kaynak doğrulaması ve branş filtreleriyle sunulur.

## Bitti ölçütü
Sponsorlu içerik etiketsiz yayınlanamaz.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-18` etiketi, GitHub push
