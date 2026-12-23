# Faz 09: Arka plan toplu veri yükleme

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 08

## Yapılacaklar
- [ ] Konu ağacı dosyası (anatomi, fizyoloji, histoloji, biyokimya, farmakoloji, patoloji, mikrobiyoloji, dahiliye ve alt konular); her konu için kaynak sayısı ve kapsam göstergesi
- [ ] Sınama seti: yaklaşık 50 soru (cevabı havuzda olan ve olmayan); toplu alımdan önce yazılır
- [ ] Kaynak izin listesi (allowlist) ve güven katmanları: resmî kurum, akademik, diğer
- [ ] Yerli kaynaklar: DergiPark (OAI-PMH, dergi kümesi ve tarih aralığıyla), resmî kurum rehberleri
- [ ] Yabancı ünlü kaynaklar: PubMed Central açık erişim alt kümesi, Europe PMC, resmî kurum ve kuruluş rehberleri (örneğin WHO, CDC, NIH), açık lisanslı ders kitapları; her kaynak için lisans ayrıca doğrulanır
- [ ] Ücretli (paywall) kaynaklar toplu alınmaz; yalnızca üst veri ve bağlantı
- [ ] Şemaya `dil` alanı; çok dilli embedding; Türkçe soruya İngilizce kaynak bulunabilir
- [ ] İş kuyruğu: indir, lisans kontrolü, PII ve içerik taraması, parçala, embedding, kaydet; kesilirse kaldığı yerden devam eder; hata alan kaynak ayrı listeye düşer; çift kayıt elenir
- [ ] Günlük ilerleme raporu, maliyet bütçesi ve üst sınır
- [ ] İlk toplu alım küçük: tek branş, birkaç yüz kayıt; sınama setiyle ölçülür, sonra genişletilir
- [ ] Otomatik teyitten geçen `onayli` olur; kayıtların küçük bir kısmı elle örneklenerek kontrol edilir
- [ ] Maliyet: toplu alımdan önce kuru çalıştırma (dry run) ile tahmini maliyet ve kayıt sayısı gösterilir; sen onaylamadan başlamaz
- [ ] Toplu alımın bütçe üst sınırı, aşılınca iş durur
- [ ] Toplu alımda her kayıt için lisans doğrulaması ve kaydı; lisansı belirsiz kayıt havuza girmez, ayrı listeye düşer

## Mobil adımlar
- [ ] Yönetim paneli web arayüzünde; mobilde Sigi yanıtında kaynağın dili ve çeviri etiketi
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Bir kaynağın hatası diğerlerini durdurmaz
- [ ] Lisansı belirsiz kaynak tam metinle değil, yalnızca üst veri ve bağlantıyla kaydedilir
- [ ] Ticari kullanıma izin vermeyen lisanslı kaynak (örneğin CC BY-NC) ticari uygulamada kullanılmaz
- [ ] İngilizce kaynaktan Türkçe yanıtta terim hatası kontrolü
- [ ] Bütçe aşılınca iş durur ve bildirir
- [ ] Aynı makale farklı kaynaklardan gelince tek kayıt olur
- [ ] Onaysız toplu alım başlamaz

## Bitti ölçütü
Konu ağacının ilk dalı sınama setinde hedef doğrulukla yanıtlanır; lisans ihlali ve çift kayıt yoktur.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-09` etiketi, GitHub push
