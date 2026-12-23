# Faz 14: Sosyal akış ve hikayeler

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 13

## Yapılacaklar
- [ ] Akış, hikayeler (24 saat), beğeni, yorum, kaydetme
- [ ] Akademik onay rozeti (elle doğrulama)
- [ ] Her akış kartında eğitim/sorumluluk notu
- [ ] Şikâyet, engelleme, moderasyon kuyruğu
- [ ] Metin, görsel, yorum ve düzenlemelerin hepsi PII kapısından geçer
- [ ] Şikâyet: gönderi, yorum, ilan ve profil için tek dokunuş; kategoriler: Spam/Dolandırıcılık, Kişisel Veri/PII İhlali, Yanıltıcı/Tehlikeli Sağlık Bilgisi, Taciz/Uygunsuz İçerik, Yasaklı Ürün
- [ ] Engelleme ve sessize alma: engellenenin gönderi, ilan, yorum ve mesajı gizlenir
- [ ] Moderasyon kuyruğu: zaman damgalı append-only kayıt; yüksek şikâyet veya PII sinyalinde içerik incelemeye kadar geçici gizlenir; kararlar (onay, kaldırma, uyarı, kısıtlama) kaydedilir
- [ ] Akış kartı: kullanıcı adı, doğrulama rozeti, branş ve sınıf etiketi, "Takip et" düğmesi, medya, beğeni, yorum, paylaş, kaydet
- [ ] Her kartta eğitim/sorumluluk notu (tasarım örneğinde yok, eklenecek)
- [ ] Video kararı: ilk sürümde yalnızca görsel mi, video da mı? Video depolama, yayın ve moderasyon maliyeti getirir (`docs/maliyet-kontrolu.md`)
- [ ] Vaka paylaşımında görsel (örneğin endoskopi) kişi ve hasta bilgisi taramasından ve rıza kontrolünden geçer

## Mobil adımlar
- [ ] Kamera/galeri paylaşımı; uzun listelerde kaydırma performansı.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Çift dokunma tekrarında tek beğeni
- [ ] Düzenleme ile filtre atlatılamaz
- [ ] Engellenen kullanıcı içeriği görünmez
- [ ] Aynı kişi aynı içeriği tekrar şikâyet edemez
- [ ] Engellenen kullanıcı mesaj yoluyla ulaşamaz

## Bitti ölçütü
Filtrelenmemiş içerik hiçbir yoldan yayınlanamaz.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-14` etiketi, GitHub push
