# Faz 14: Sosyal akış ve hikayeler

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 13

## Yapılacaklar
- [x] Akış, hikayeler (24 saat), beğeni, yorum, kaydetme
- [x] Akademik onay rozeti (elle doğrulama)
- [x] Her akış kartında eğitim/sorumluluk notu
- [x] Şikâyet, engelleme, moderasyon kuyruğu
- [x] Metin, görsel, yorum ve düzenlemelerin hepsi PII kapısından geçer
- [x] Şikâyet: gönderi, yorum, ilan ve profil için tek dokunuş; kategoriler: Spam/Dolandırıcılık, Kişisel Veri/PII İhlali, Yanıltıcı/Tehlikeli Sağlık Bilgisi, Taciz/Uygunsuz İçerik, Yasaklı Ürün
- [x] Engelleme ve sessize alma: engellenenin gönderi, ilan, yorum ve mesajı gizlenir
- [x] Moderasyon kuyruğu: zaman damgalı append-only kayıt; yüksek şikâyet veya PII sinyalinde içerik incelemeye kadar geçici gizlenir; kararlar (onay, kaldırma, uyarı, kısıtlama) kaydedilir
- [x] Akış kartı: kullanıcı adı, doğrulama rozeti, branş ve sınıf etiketi, "Takip et" düğmesi, medya, beğeni, yorum, paylaş, kaydet
- [x] Her kartta eğitim/sorumluluk notu (tasarım örneğinde yok, eklenecek)
- [x] Video kararı: ilk sürümde yalnızca görsel mi, video da mı? Video depolama, yayın ve moderasyon maliyeti getirir (`docs/maliyet-kontrolu.md`)
- [x] Vaka paylaşımında görsel (örneğin endoskopi) kişi ve hasta bilgisi taramasından ve rıza kontrolünden geçer

## Mobil adımlar
- [x] Kamera/galeri paylaşımı; uzun listelerde kaydırma performansı.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Çift dokunma tekrarında tek beğeni
- [x] Düzenleme ile filtre atlatılamaz
- [x] Engellenen kullanıcı içeriği görünmez
- [x] Aynı kişi aynı içeriği tekrar şikâyet edemez
- [x] Engellenen kullanıcı mesaj yoluyla ulaşamaz

## Bitti ölçütü
Filtrelenmemiş içerik hiçbir yoldan yayınlanamaz.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-14` etiketi, GitHub push
