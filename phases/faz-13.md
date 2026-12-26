# Faz 13: 2D-to-3D (deneysel)

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 12

## Yapılacaklar
- [x] Tahta fotoğrafı, görsel veya PDF/slayt sayfasından kuyrukta kabartma veya derinlik sahnesi
- [x] Oran ve güven skoru; "yaklaşık görselleştirme" etiketi
- [x] Girdi PII kapısından geçer
- [x] Maliyet: ücretli üretim işleri için kota ve iş başına maliyet üst sınırı

## Mobil adımlar
- [x] Kamera ile tahta fotoğrafı; iş kuyruğu ve bildirimle sonuç.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Düşük güvende sonuç sunulmaz
- [x] İş iptali ve zaman aşımı
- [x] İnsan yüzü içeren görsel reddedilir
- [x] Kota dolunca iş kuyruğa alınmaz

## Bitti ölçütü
Sonuç anatomik referans gibi sunulmaz.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-13` etiketi, GitHub push
