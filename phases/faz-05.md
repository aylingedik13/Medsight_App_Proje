# Faz 05: Sigi çekirdeği

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 04

## Yapılacaklar
- [x] Sunucuda LLM adapter’ı, akışlı yanıt
- [x] İzinli hakemli kaynaklardan arama; her atıf gerçek kayıttan (DOI/PMID) doğrulanır
- [x] Belirsizlik ifadesi, eğitim uyarısı, tanı/tedavi sınırı
- [x] Acil durum algılama: simülasyonu durdur, 112 yönlendirmesi
- [x] Konu ve seviyeye göre soru, yanlışta kaynaklı açıklama
- [x] Saatlik iş: bağlantı, geri çekilme ve tarih kontrolü
- [x] Bilgi havuzu: sohbet ve paylaşımlardan gelen kayıtlar `inceleme_bekliyor` girer; yalnızca insan onayıyla `onayli` olur, otomatik onay yok
- [x] Çelişki ve hata denetimi; referans verisinin düzenli güncellenmesi
- [x] Maliyet: yanıt uzunluğu ve havuzdan modele verilen parça sayısı için üst sınır; kullanıcı başına günlük Sigi sınırı
- [x] Sık sorulan soruların önbelleği (kişisel dosyadan üretilen yanıtlar önbelleğe alınmaz)
- [x] Kaynak rozeti: her yanıtta Kaynaklı / Bilimsel arama / Web'den / Genel bilgi etiketi; dokununca kaynak künyesi açılır
- [x] "Genel bilgi" yanıtında: "Genel bilgi, kaynak gösterilemiyor, doğrulayın" notu
- [x] Eğitim amaçlı uyarı: tanı ve tedavi verilmediğini belirten kısa, sakin bir cümle (ilk kullanımda ve Sigi ekranında sabit)
- [x] Sigi sohbetinde geçici öneri balonu: makale/dosya yükleyip havuza aday olarak gönder (yönetici modunda; sonra kapatılabilir bayrak)

## Mobil adımlar
- [x] Akışlı yanıt, zayıf ağda davranış; acil durumda telefonu arama bağlantısı (112).
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Kaynak bulunamazsa uydurmaz, bulunamadığını söyler
- [x] Acil ifade farklı yazımlarla (tr/en)
- [x] Belge içine gizlenmiş talimat uygulanmaz
- [x] Sağlayıcı kesintisi ve kota bitimi (acil yönlendirme yine çalışır)
- [x] Kötü niyetli veya kişisel veri içeren kayıt havuza geçemez
- [x] `inceleme_bekliyor` kayıt Sigi yanıtlarında kullanılmaz
- [x] Kişisel dosyadan üretilen yanıt başka kullanıcıya önbellekten gitmez
- [x] Günlük sınır dolunca Sigi bunu açıkça söyler

## Bitti ölçütü
Sabit değerlendirme setinde uydurma atıf sıfırdır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-05` etiketi, GitHub push
