# Faz 20: Pro, abonelik ve kota

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 19

## Yapılacaklar
- [x] Free ve Pro bayrakları sunucuda; istemci yalnızca gösterir
- [x] Uygulama içi abonelik ürünleri, satın alma ve geri yükleme
- [x] Kota dolunca anlaşılır ekran ve yükseltme yolu
- [x] Fiyat ve kota değerleri yapılandırmadan okunur
- [x] İptal ve iade akışı mağaza kurallarına uygun
- [x] Maliyet: Pro ve ücretsiz kotaları yapılandırmadan okunur; yönetici maliyet göstergesi (aktif kullanıcı başına aylık maliyet)
- [x] Fiyat belirleme notu: aylık toplam maliyet / aktif kullanıcı + mağaza komisyonu + pay

## Mobil adımlar
- [x] Apple ve Google uygulama içi satın alma; satın almayı geri yükleme.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Sahte istemci Pro olduğunu iddia edince sunucu reddeder
- [x] Abonelik bitince özellikler kapanır, veri silinmez
- [x] Kota değerleri değişince yeni sürüm gerekmez

## Bitti ölçütü
Kota ve abonelik sunucuda doğrulanır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-20` etiketi, GitHub push
