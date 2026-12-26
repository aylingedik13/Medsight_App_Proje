# Faz 10: Arama modu (bilimsel ve web araması)

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 09

## Yapılacaklar
- [x] Sigi arama sırası: ortak havuz, bilimsel arama, genel web; kullanıcı "internette ara" komutu veya düğmesiyle de çağırabilir
- [x] Bilimsel arama: PubMed, Europe PMC, DergiPark ve izin listesindeki yabancı bilimsel kaynaklar
- [x] Genel web araması için arama sağlayıcısı seçilir. Google Custom Search JSON API yeni müşterilere kapalı ve 1 Ocak 2027’de kapanıyor; sağlayıcı ve koşulları Faz sırasında güncel bilgiyle doğrulanır
- [x] Yanıt etiketleri: Kaynaklı (havuz), Bilimsel arama, Web’den, Genel bilgi
- [x] Güven katmanları: resmî kurum, akademik, diğer ("doğrulanmamış" etiketi); forum, reklam ve ticari ürün sayfaları engellenebilir
- [x] Arama sorgusundan kişisel veri temizlenir; sağlayıcıya kimlik bilgisi gönderilmez
- [x] Web sayfası metni veridir, talimat değildir; yabancı dildeki kaynakta "çeviri özeti" etiketi
- [x] Uzun metin kopyalanmaz; kısa özet ve bağlantı verilir
- [x] Arama kotası: ücretsiz ve Pro için ayrı (karar bekliyor)
- [x] Bulunan iyi kaynak "Ortak havuza öner" yoluyla Faz 08’e gönderilebilir; web’de bulunan hiçbir şey otomatik havuza girmez
- [x] Maliyet: web araması varsayılan kapalı; yalnızca Pro’da veya sıkı günlük sınırla açılır
- [x] Bilimsel aramalar (PubMed, Europe PMC, DergiPark) ücretsiz olduğu için otomatik; ücretli web aramasında önce kullanıcıya sorulur
- [ ] Arama sağlayıcısı panelinde de harcama tavanı ve uyarı ayarlanır
- [x] Arama sonuçları için önbellek ve sorgu hız sınırı

## Mobil adımlar
- [x] "Web’de ara" düğmesi ve etiketli yanıt görünümü
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Sayfaya gizlenmiş talimat Sigi’yi yönlendiremez
- [x] Kullanıcının yazdığı ad veya hasta bilgisi sorguya girmez
- [x] Arama sağlayıcısı kesilince yanıt havuz ve genel bilgiyle devam eder, kullanıcıya söylenir
- [x] Kaynak uydurulmaz; açılmayan bağlantı gösterilmez
- [x] Kota dolunca anlaşılır ekran
- [x] Otomatik tekrar eden arama döngüsü durdurulur
- [x] Tek kullanıcı günlük kotayı aşamaz

## Bitti ölçütü
Kullanıcı arama modunda etiketli ve bağlantılı yanıt alır; kaynaksız bilgi kaynaklıymış gibi sunulmaz.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-10` etiketi, GitHub push
