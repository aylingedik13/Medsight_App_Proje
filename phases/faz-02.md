

# Faz 02: Kimlik, branş ve hesap yaşam döngüsü

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 01

## Yapılacaklar
- [x] E-posta + parola, telefon + SMS OTP (yerelde mock)
- [x] Benzersiz `@kullanici_adi` (büyük/küçük harf duyarsız, veritabanı kısıtı, ayrılmış adlar)
- [x] Rol seçimi: öğrenci, çalışan, meraklı (doğrulanmamış beyan olarak)
- [x] 2FA (TOTP + kurtarma kodları), oturum listesi ve iptali
- [x] Dondurma ve geri döndürme; 30 gün beklemeli silme ve anonimleştirme
- [ ] Branş seçimi iki kademeli: önce kategori (Lisans / Ön lisans / Sağlık çalışanı / Diğer-Meraklı), sonra o kategoriye ait branş listesi; arama kutusu zorunlu
- [ ] Lisans örnekleri: Tıp, Diş Hekimliği, Eczacılık, Hemşirelik, Ebelik, Fizyoterapi ve Rehabilitasyon, Beslenme ve Diyetetik, Ergoterapi, Odyoloji, Dil ve Konuşma Terapisi, Sağlık Yönetimi, Acil Yardım ve Afet Yönetimi, Gerontoloji 
- [ ] Ön lisans örnekleri: Tıbbi Laboratuvar Teknikleri, Anestezi, İlk ve Acil Yardım, Ameliyathane Hizmetleri, Tıbbi Görüntüleme Teknikleri, Radyoterapi, Ağız ve Diş Sağlığı, Eczane Hizmetleri, Fizyoterapi, Yaşlı Bakımı, Diyaliz, Odyometri, Patoloji Laboratuvar Teknikleri, Tıbbi Dokümantasyon (liste resmî program adlarıyla doğrulanır)
- [ ] Branş listesi koda gömülmez; veri dosyasından gelir, yönetici ekranından güncellenir
- [ ] Her listede "Listede yok, ekle": kullanıcının yazdığı ad kaydedilir, yönetici onaylayınca listeye girer
- [x] Oturum süresi: erişim token’ı ömrü ve yenileme; "tüm cihazlardan çıkış"
- [x] Şüpheli giriş veya parola/OTP değişiminde eski oturumların iptali
- [x] Silme öncesi açık onay ve geri dönüş süresi bilgisi; anonimleştirme ve yasal saklama sınırları

- [x] Rol modeli: standart kullanıcı ve admin/yetkili rol (rol sunucuda tutulur); admin için 2FA zorunlu

## Mobil adımlar
- [x] SMS/OTP otomatik doldurma, parola yöneticisi; token SecureStore içinde.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Aynı adı iki eşzamanlı kayıt alamaz
- [x] I/İ/ı/i içeren adlar tutarlı işlenir (yalnızca ASCII önerilir)
- [x] OTP süresi dolmuş, tekrar kullanılmış, sınır aşılmış
- [x] 30. günden önce girişle silme iptali
- [x] Hata mesajı hesabın var olup olmadığını açıklamaz
- [x] Parola değişince eski token’la istek reddedilir
- [x] Silme talebinden sonra kişisel veri ve özel notlar kalmaz

## Ayrıntılı kapsam
Branş Profilleri ve Kullanıcı Deneyimi: Tıp, Hemşirelik, Eczacılık ve Ebelik branş seçimleri ile kişiselleştirilmiş akışlar, hesap yaşam döngüsü ve sade sosyal/öğrenme arayüzü yapılandırılır.

## Bu faza eklenen maddeler
[x] Oturum Süresi ve Güvenli Çıkış Yönetimi: Aktif oturumların geçerlilik süresi (token expiry / refresh) tanımlanır; kullanıcı tek cihazdan veya "Tüm Cihazlardan Çıkış Yap" seçeneğiyle tüm oturumlarını sonlandırabilir. Şüpheli girişlerde veya şifre/OTP değişiminde eski oturumlar iptal edilir.

[x] Hesap Dondurma, Silme ve Veri Saklama Sınırları: Kullanıcı profil ayarlarından hesabını geçici olarak dondurabilir veya kalıcı silme talebi oluşturabilir. Silme talebi sonrasında kişisel veriler, profil bilgileri ve özel notlar gizlilik/yasal saklama sınırlarına uygun olarak anonimleştirilir veya silinir; işlem öncesinde kullanıcıya açık onay ve geri dönüş süresi bilgisi sunulur.

## Bitti ölçütü
Tüm akışlar uçtan uca testlidir.

## Kapanış

- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-02` etiketi, GitHub push
