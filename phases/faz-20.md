# Faz 20: Pro, abonelik ve kota

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 19

## Yapılacaklar
- [ ] Free ve Pro bayrakları sunucuda; istemci yalnızca gösterir
- [ ] Uygulama içi abonelik ürünleri, satın alma ve geri yükleme
- [ ] Kota dolunca anlaşılır ekran ve yükseltme yolu
- [ ] Fiyat ve kota değerleri yapılandırmadan okunur
- [ ] İptal ve iade akışı mağaza kurallarına uygun
- [ ] Maliyet: Pro ve ücretsiz kotaları yapılandırmadan okunur; yönetici maliyet göstergesi (aktif kullanıcı başına aylık maliyet)
- [ ] Fiyat belirleme notu: aylık toplam maliyet / aktif kullanıcı + mağaza komisyonu + pay

## Mobil adımlar
- [ ] Apple ve Google uygulama içi satın alma; satın almayı geri yükleme.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Sahte istemci Pro olduğunu iddia edince sunucu reddeder
- [ ] Abonelik bitince özellikler kapanır, veri silinmez
- [ ] Kota değerleri değişince yeni sürüm gerekmez

## Bitti ölçütü
Kota ve abonelik sunucuda doğrulanır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-20` etiketi, GitHub push
