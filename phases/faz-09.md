# Faz 09: Arka plan toplu veri yükleme

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 08

## Yapılacaklar
- [x] Konu ağacı dosyası (anatomi, fizyoloji, histoloji, biyokimya, farmakoloji, patoloji, mikrobiyoloji, dahiliye ve alt konular); her konu için kaynak sayısı ve kapsam göstergesi
- [x] Sınama seti: yaklaşık 50 soru (cevabı havuzda olan ve olmayan); toplu alımdan önce yazılır
- [x] Kaynak izin listesi (allowlist) ve güven katmanları: resmî kurum, akademik, diğer
- [x] Yerli kaynaklar: DergiPark (OAI-PMH, dergi kümesi ve tarih aralığıyla), resmî kurum rehberleri
- [x] Yabancı ünlü kaynaklar: PubMed Central açık erişim alt kümesi, Europe PMC, resmî kurum ve kuruluş rehberleri (örneğin WHO, CDC, NIH), açık lisanslı ders kitapları; her kaynak için lisans ayrıca doğrulanır
- [x] Ücretli (paywall) kaynaklar toplu alınmaz; yalnızca üst veri ve bağlantı
- [x] Şemaya `dil` alanı; çok dilli embedding; Türkçe soruya İngilizce kaynak bulunabilir
- [x] İş kuyruğu: indir, lisans kontrolü, PII ve içerik taraması, parçala, embedding, kaydet; kesilirse kaldığı yerden devam eder; hata alan kaynak ayrı listeye düşer; çift kayıt elenir
- [x] Günlük ilerleme raporu, maliyet bütçesi ve üst sınır
- [x] İlk toplu alım küçük: tek branş, birkaç yüz kayıt; sınama setiyle ölçülür, sonra genişletilir
- [x] Otomatik teyitten geçen `onayli` olur; kayıtların küçük bir kısmı elle örneklenerek kontrol edilir
- [x] Maliyet: toplu alımdan önce kuru çalıştırma (dry run) ile tahmini maliyet ve kayıt sayısı gösterilir; sen onaylamadan başlamaz
- [x] Toplu alımın bütçe üst sınırı, aşılınca iş durur
- [x] Toplu alımda her kayıt için lisans doğrulaması ve kaydı; lisansı belirsiz kayıt havuza girmez, ayrı listeye düşer

## Mobil adımlar
- [x] Yönetim paneli web arayüzünde; mobilde Sigi yanıtında kaynağın dili ve çeviri etiketi
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Bir kaynağın hatası diğerlerini durdurmaz
- [x] Lisansı belirsiz kaynak tam metinle değil, yalnızca üst veri ve bağlantıyla kaydedilir
- [x] Ticari kullanıma izin vermeyen lisanslı kaynak (örneğin CC BY-NC) ticari uygulamada kullanılmaz
- [x] İngilizce kaynaktan Türkçe yanıtta terim hatası kontrolü
- [x] Bütçe aşılınca iş durur ve bildirir
- [x] Aynı makale farklı kaynaklardan gelince tek kayıt olur
- [x] Onaysız toplu alım başlamaz

## Bitti ölçütü
Konu ağacının ilk dalı sınama setinde hedef doğrulukla yanıtlanır; lisans ihlali ve çift kayıt yoktur.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-09` etiketi, GitHub push
