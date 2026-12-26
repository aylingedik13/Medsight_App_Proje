# Faz 16: Vaka motoru ve branş şablonları

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 15

## Yapılacaklar
- [x] Sürümlü vaka grafiği (düğüm, dal, eşzamanlı müdahale, birden çok sonuç)
- [x] Örnek çözüm panosu, 1-5 yıldız, paylaşım ve tartışma
- [x] Vakalar kurgusaldır ve yayından önce uzman onayı alır
- [x] Vaka çözümü 3 seviyeli; tartışma etiketleri: Temel Bilim/Anatomi, Süreç ve Takip, Alternatif Yaklaşım, Kaynak/Literatür (filtrelenebilir)
- [x] Hemşirelik, Eczacılık ve Ebelik için vaka ve kontrol kartı şablonları
- [x] Günlük çalışma özeti: çözülen vaka, ortalama yıldız/doğruluk, en çok çalışılan konular, tekrar edilen not ve kartlar
- [x] Vaka taslağı: havuzdaki `vaka_raporu` kayıtlarından vaka grafiği üretilir; her düğüm kaynak parçaya bağlanır
- [x] Üretilen vaka `taslak` durumundadır; uzman onayı olmadan kullanıcıya açılmaz
- [x] Kaynak vaka raporundaki kimlik niteliği taşıyan ayrıntılar (ad, tarih, kurum) taslağa taşınmaz

## Mobil adımlar
- [ ] Yarıda bırakılan vakanın devam ettirilmesi; gerçek cihazda akıcılık.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Çıkmaz düğüm ve döngü doğrulaması
- [x] Yarıda kalan vakayı sürdürme
- [x] Vaka güncellenince eski oturum eski sürümde kalır
- [x] Etiketsiz yorum eklenemez
- [x] Özet kartı hiç etkinlik yokken boş durumu gösterir
- [x] Kaynağı havuzda olmayan vaka üretilmez
- [x] Taslakta kaynakta bulunmayan klinik bulgu olmadığı kontrol edilir

## Ayrıntılı kapsam
3 Seviyeli Vaka Motoru ve Branş Şablonları: Klinik vaka çözüm akışı, tartışma etiketleri ve Hemşirelik, Eczacılık ile Ebelik odaklarına uygun vaka/kontrol kartı yapıları devreye alınır.

## Bu faza eklenen maddeler
Ek: Vaka Tartışmalarında Etiketli Bakış Açıları
[x] Etiketli Yorum ve Bakış Açısı Kategorileri: Birden fazla kullanıcının yorum yapabildiği vakalarda, yorum eklerken veya görüntülerken sade perspektif etiketleri (Temel Bilim / Anatomi, Süreç ve Takip, Alternatif Yaklaşım, Kaynak / Literatür) kullanılır; kullanıcılar yorumları bu etiketlere göre filtreleyip farklı muhakeme yollarını kolayca karşılaştırabilir.

## Bitti ölçütü
En az üç onaylı vaka baştan sona oynanır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-16` etiketi, GitHub push
