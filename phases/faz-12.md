# Faz 12: 3D anatomi stüdyosu

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 11

## Yapılacaklar
- [ ] Lisanslı glTF modeller, katman, opaklık, koordinat pinleri, sahne kaydı
- [ ] Konu -> sahne eşlemesi; Sigi yanlış yanıtta ilgili sahneyi açar
- [ ] PDF/slayttan renk kodlu özet (sayfa referanslı), nota kaydetme
- [ ] Slayt özetinden hızlı kontrol kartları (soru-cevap, kavram-tanım) ve kilit kavram listesi; Notlarım’dan erişim
- [ ] Metinden kelime/terim seçimi
- [ ] Görselden bölge tespiti yalnızca doğrulanmış hazır modellere eşlenir; uydurma 3D üretilmez
- [ ] Yakınlaştıkça artan ayrıntı ve 3D üzerinde not alma

## Mobil adımlar
- [ ] expo-gl ve three gerçek cihazda ölçülür (hedef 30 fps); 2D yedek görünüm.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Zayıf cihazda ve WebGL yokken 2D yedek görünüm
- [ ] Sahne yokken anlaşılır boş durum
- [ ] Taranmış, parolalı veya çok büyük PDF
- [ ] Özetteki her madde kaynak sayfaya bağlanır
- [ ] Eşleşen doğrulanmış model yoksa 3D açılmaz, açıklama gösterilir

## Ayrıntılı kapsam
3D Anatomi Stüdyosu (Bölge Tanıma + Hazır Model): Görsel/fotoğraf üzerinden bölge tespiti ve önceden doğrulanmış .glb/.gltf modellerin açılması, uydurma 3D üretimden kaçınma, yakınlaştıkça artan ayrıntı/odak kurgusu ve 3D üzerinde not alma akışı oluşturulur.

## Bitti ölçütü
Gerçek telefon, tablet ve tarayıcıda hedef fps sağlanır.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-12` etiketi, GitHub push
