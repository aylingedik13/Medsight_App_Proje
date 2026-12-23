# Faz 16: Vaka motoru ve branş şablonları

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 15

## Yapılacaklar
- [ ] Sürümlü vaka grafiği (düğüm, dal, eşzamanlı müdahale, birden çok sonuç)
- [ ] Örnek çözüm panosu, 1-5 yıldız, paylaşım ve tartışma
- [ ] Vakalar kurgusaldır ve yayından önce uzman onayı alır
- [ ] Vaka çözümü 3 seviyeli; tartışma etiketleri: Temel Bilim/Anatomi, Süreç ve Takip, Alternatif Yaklaşım, Kaynak/Literatür (filtrelenebilir)
- [ ] Hemşirelik, Eczacılık ve Ebelik için vaka ve kontrol kartı şablonları
- [ ] Günlük çalışma özeti: çözülen vaka, ortalama yıldız/doğruluk, en çok çalışılan konular, tekrar edilen not ve kartlar
- [ ] Vaka taslağı: havuzdaki `vaka_raporu` kayıtlarından vaka grafiği üretilir; her düğüm kaynak parçaya bağlanır
- [ ] Üretilen vaka `taslak` durumundadır; uzman onayı olmadan kullanıcıya açılmaz
- [ ] Kaynak vaka raporundaki kimlik niteliği taşıyan ayrıntılar (ad, tarih, kurum) taslağa taşınmaz

## Mobil adımlar
- [ ] Yarıda bırakılan vakanın devam ettirilmesi; gerçek cihazda akıcılık.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Çıkmaz düğüm ve döngü doğrulaması
- [ ] Yarıda kalan vakayı sürdürme
- [ ] Vaka güncellenince eski oturum eski sürümde kalır
- [ ] Etiketsiz yorum eklenemez
- [ ] Özet kartı hiç etkinlik yokken boş durumu gösterir
- [ ] Kaynağı havuzda olmayan vaka üretilmez
- [ ] Taslakta kaynakta bulunmayan klinik bulgu olmadığı kontrol edilir

## Ayrıntılı kapsam
3 Seviyeli Vaka Motoru ve Branş Şablonları: Klinik vaka çözüm akışı, tartışma etiketleri ve Hemşirelik, Eczacılık ile Ebelik odaklarına uygun vaka/kontrol kartı yapıları devreye alınır.

## Bu faza eklenen maddeler
Ek: Vaka Tartışmalarında Etiketli Bakış Açıları
[ ] Etiketli Yorum ve Bakış Açısı Kategorileri: Birden fazla kullanıcının yorum yapabildiği vakalarda, yorum eklerken veya görüntülerken sade perspektif etiketleri (Temel Bilim / Anatomi, Süreç ve Takip, Alternatif Yaklaşım, Kaynak / Literatür) kullanılır; kullanıcılar yorumları bu etiketlere göre filtreleyip farklı muhakeme yollarını kolayca karşılaştırabilir.

## Bitti ölçütü
En az üç onaylı vaka baştan sona oynanır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-16` etiketi, GitHub push
