# Faz 05: Sigi çekirdeği

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 04

## Yapılacaklar
- [ ] Sunucuda LLM adapter’ı, akışlı yanıt
- [ ] İzinli hakemli kaynaklardan arama; her atıf gerçek kayıttan (DOI/PMID) doğrulanır
- [ ] Belirsizlik ifadesi, eğitim uyarısı, tanı/tedavi sınırı
- [ ] Acil durum algılama: simülasyonu durdur, 112 yönlendirmesi
- [ ] Konu ve seviyeye göre soru, yanlışta kaynaklı açıklama
- [ ] Saatlik iş: bağlantı, geri çekilme ve tarih kontrolü
- [ ] Bilgi havuzu: sohbet ve paylaşımlardan gelen kayıtlar `inceleme_bekliyor` girer; yalnızca insan onayıyla `onayli` olur, otomatik onay yok
- [ ] Çelişki ve hata denetimi; referans verisinin düzenli güncellenmesi
- [ ] Maliyet: yanıt uzunluğu ve havuzdan modele verilen parça sayısı için üst sınır; kullanıcı başına günlük Sigi sınırı
- [ ] Sık sorulan soruların önbelleği (kişisel dosyadan üretilen yanıtlar önbelleğe alınmaz)
- [ ] Kaynak rozeti: her yanıtta Kaynaklı / Bilimsel arama / Web'den / Genel bilgi etiketi; dokununca kaynak künyesi açılır
- [ ] "Genel bilgi" yanıtında: "Genel bilgi, kaynak gösterilemiyor, doğrulayın" notu
- [ ] Eğitim amaçlı uyarı: tanı ve tedavi verilmediğini belirten kısa, sakin bir cümle (ilk kullanımda ve Sigi ekranında sabit)
- [ ] Sigi sohbetinde geçici öneri balonu: makale/dosya yükleyip havuza aday olarak gönder (yönetici modunda; sonra kapatılabilir bayrak)

## Mobil adımlar
- [ ] Akışlı yanıt, zayıf ağda davranış; acil durumda telefonu arama bağlantısı (112).
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Kaynak bulunamazsa uydurmaz, bulunamadığını söyler
- [ ] Acil ifade farklı yazımlarla (tr/en)
- [ ] Belge içine gizlenmiş talimat uygulanmaz
- [ ] Sağlayıcı kesintisi ve kota bitimi (acil yönlendirme yine çalışır)
- [ ] Kötü niyetli veya kişisel veri içeren kayıt havuza geçemez
- [ ] `inceleme_bekliyor` kayıt Sigi yanıtlarında kullanılmaz
- [ ] Kişisel dosyadan üretilen yanıt başka kullanıcıya önbellekten gitmez
- [ ] Günlük sınır dolunca Sigi bunu açıkça söyler

## Bitti ölçütü
Sabit değerlendirme setinde uydurma atıf sıfırdır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-05` etiketi, GitHub push
