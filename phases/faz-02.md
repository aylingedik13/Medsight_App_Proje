# Faz 02: Kimlik, branş ve hesap yaşam döngüsü

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 01

## Yapılacaklar
- [ ] E-posta + parola, telefon + SMS OTP (yerelde mock)
- [ ] Benzersiz `@kullanici_adi` (büyük/küçük harf duyarsız, veritabanı kısıtı, ayrılmış adlar)
- [ ] Rol seçimi: öğrenci, çalışan, meraklı (doğrulanmamış beyan olarak)
- [ ] 2FA (TOTP + kurtarma kodları), oturum listesi ve iptali
- [ ] Dondurma ve geri döndürme; 30 gün beklemeli silme ve anonimleştirme
- [ ] Branş seçimi: Tıp, Hemşirelik, Eczacılık, Ebelik (kişiselleştirilmiş akış için; ilk sürümde hangi branşların açılacağı `docs/acik-konular.md`’de bekliyor)
- [ ] Oturum süresi: erişim token’ı ömrü ve yenileme; "tüm cihazlardan çıkış"
- [ ] Şüpheli giriş veya parola/OTP değişiminde eski oturumların iptali
- [ ] Silme öncesi açık onay ve geri dönüş süresi bilgisi; anonimleştirme ve yasal saklama sınırları

- [ ] Rol modeli: standart kullanıcı ve admin/yetkili rol (rol sunucuda tutulur); admin için 2FA zorunlu

## Mobil adımlar
- [ ] SMS/OTP otomatik doldurma, parola yöneticisi; token SecureStore içinde.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Aynı adı iki eşzamanlı kayıt alamaz
- [ ] I/İ/ı/i içeren adlar tutarlı işlenir (yalnızca ASCII önerilir)
- [ ] OTP süresi dolmuş, tekrar kullanılmış, sınır aşılmış
- [ ] 30. günden önce girişle silme iptali
- [ ] Hata mesajı hesabın var olup olmadığını açıklamaz
- [ ] Parola değişince eski token’la istek reddedilir
- [ ] Silme talebinden sonra kişisel veri ve özel notlar kalmaz

## Ayrıntılı kapsam
Branş Profilleri ve Kullanıcı Deneyimi: Tıp, Hemşirelik, Eczacılık ve Ebelik branş seçimleri ile kişiselleştirilmiş akışlar, hesap yaşam döngüsü ve sade sosyal/öğrenme arayüzü yapılandırılır.

## Bu faza eklenen maddeler
[ ] Oturum Süresi ve Güvenli Çıkış Yönetimi: Aktif oturumların geçerlilik süresi (token expiry / refresh) tanımlanır; kullanıcı tek cihazdan veya "Tüm Cihazlardan Çıkış Yap" seçeneğiyle tüm oturumlarını sonlandırabilir. Şüpheli girişlerde veya şifre/OTP değişiminde eski oturumlar iptal edilir.

[ ] Hesap Dondurma, Silme ve Veri Saklama Sınırları: Kullanıcı profil ayarlarından hesabını geçici olarak dondurabilir veya kalıcı silme talebi oluşturabilir. Silme talebi sonrasında kişisel veriler, profil bilgileri ve özel notlar gizlilik/yasal saklama sınırlarına uygun olarak anonimleştirilir veya silinir; işlem öncesinde kullanıcıya açık onay ve geri dönüş süresi bilgisi sunulur.

## Bitti ölçütü
Tüm akışlar uçtan uca testlidir.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-02` etiketi, GitHub push
