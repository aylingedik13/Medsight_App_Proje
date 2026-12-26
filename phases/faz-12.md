# Faz 12: 3D anatomi stüdyosu

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 11

## Yapılacaklar
- [x] Lisanslı glTF modeller, katman, opaklık, koordinat pinleri, sahne kaydı
- [x] Konu -> sahne eşlemesi; Sigi yanlış yanıtta ilgili sahneyi açar
- [x] PDF/slayttan renk kodlu özet (sayfa referanslı), nota kaydetme
- [x] Slayt özetinden hızlı kontrol kartları (soru-cevap, kavram-tanım) ve kilit kavram listesi; Notlarım’dan erişim
- [x] Metinden kelime/terim seçimi
- [x] Görselden bölge tespiti yalnızca doğrulanmış hazır modellere eşlenir; uydurma 3D üretilmez
- [x] Yakınlaştıkça artan ayrıntı ve 3D üzerinde not alma

## Mobil adımlar
- [ ] expo-gl ve three gerçek cihazda ölçülür (hedef 30 fps); 2D yedek görünüm.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Zayıf cihazda ve WebGL yokken 2D yedek görünüm
- [x] Sahne yokken anlaşılır boş durum
- [x] Taranmış, parolalı veya çok büyük PDF
- [x] Özetteki her madde kaynak sayfaya bağlanır
- [x] Eşleşen doğrulanmış model yoksa 3D açılmaz, açıklama gösterilir

## Ayrıntılı kapsam
3D Anatomi Stüdyosu (Bölge Tanıma + Hazır Model): Görsel/fotoğraf üzerinden bölge tespiti ve önceden doğrulanmış .glb/.gltf modellerin açılması, uydurma 3D üretimden kaçınma, yakınlaştıkça artan ayrıntı/odak kurgusu ve 3D üzerinde not alma akışı oluşturulur.

## Bitti ölçütü
Gerçek telefon, tablet ve tarayıcıda hedef fps sağlanır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-12` etiketi, GitHub push
