# Faz 07: Ortak bilgi havuzu (Global RAG) ve admin veri besleme

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 06

## Yapılacaklar
- [x] Admin sohbetten veya panelden PDF/bağlantı eklediğinde `kapsam: genel` ve `dogrulama_durumu: onayli` olarak parçalanıp vektör veritabanına yazılıyor.
- [x] Standart bir kullanıcı aynı konuda Sigi'ye soru sorduğunda, adminin eklediği `genel` kayıttan kaynak göstererek yanıt alabiliyor.
- [x] Standart bir kullanıcının kendi yüklediği `kisisel` dosya, başka bir kullanıcının Sigi sorgusunda kesinlikle dönmüyor.
- [x] `inceleme_bekliyor` durumundaki kayıtlar onaylanmadan `genel` yanıtlarda kesin bilgi gibi sunulmuyor.
- [x] `PII` veya yasaklı kelime içeren dosyalar havuza eklenmeden reddediliyor ve kullanıcıya gerekçe bildiriliyor.
- [x] Ek: Admin hesaplarında 2FA zorunlu; her admin yüklemesi ve onayı denetim kaydına (append-only) yazılır
- [x] Ek: Hesap silinince o kullanıcının `kisisel` parçaları vektör indeksinden de silinir
- [x] Karar: Sigi havuzda karşılık yoksa kendi genel bilgisiyle de yanıt verebilir; bu bölüm "Genel bilgi, kaynak gösterilemiyor, doğrulayın" etiketiyle ayrı sunulur. Havuzdan gelen bölüm "Kaynaklı" etiketiyle kaynak gösterir
- [x] "Kaynaklı" etiketli her cümle bir havuz parçasına bağlanır; bağlanamayan cümle "Genel bilgi" bölümüne geçer (dayanak denetimi)
- [x] Doz, tanı ölçütü ve tedavi gibi klinik ayrıntılar kaynaksız verilmez; havuzda yoksa Sigi bunu söyler
- [x] Toplu veri alımı: admin sohbete veya panele DergiPark ve benzeri sitelerden bağlantı listesi verir; işler kuyrukta çalışır, ilerleme ve hata raporu görünür
- [x] DergiPark için sayfa kazıma yerine OAI-PMH (dergipark.org.tr/api/public/oai) ile dergi kümesi ve tarih aralığına göre üst veri alınır; tam metin yalnızca lisansı izin veriyorsa indirilir
- [x] Otomatik teyit: kaynak gerçekten var mı (kimlik/DOI çözülüyor), dergi ve yayın tarihi, geri çekilme, lisans, çift kayıt, PII ve içerik taraması; geçerse `onayli`, kalırsa `inceleme_bekliyor` ve gerekçe yazılır
- [x] Yeni `kaynak_turu` değeri: `vaka_raporu` (vaka örnekleri için)
- [x] Lisans kaydı: her kaynakta lisans türü (CC0, CC BY vb.) ve kaynak bağlantısı saklanır
- [x] Uygulama ücretliyse NC (ticari olmayan) lisanslı içerik otomatik elenir
- [x] Yönetici ekranı: maliyet panosu (bugünkü harcama, kota, kill switch, %50/%80/%100 uyarıları); yönetici 2FA ve denetim kaydı

## Mobil adımlar
- [x] Yükleme paneli web arayüzünde; mobilde Sigi yanıtında kaynak gösterimi ve "inceleme bekliyor" etiketi
- [ ] Kişisel dosya yükleme (dosya seçici) iOS ve Android'de denendi
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Başka kullanıcının `kisisel` parçası hiçbir sorguda dönmez (filtre sunucuda, istemciden değiştirilemez)
- [x] Standart kullanıcı kendini `admin` göstererek `onayli` kayıt ekleyemez
- [x] PDF içine gizlenmiş talimat Sigi tarafından uygulanmaz (içerik veridir)
- [x] Lisansı doğrulanamayan kaynak `genel` havuza girmez
- [x] Havuzda karşılığı olmayan soruda kaynak gösterilmez ve yanıt genel bilgi olarak etiketlenir
- [x] 500 bağlantılık toplu yüklemede bir kaynağın hatası diğerlerini durdurmaz
- [x] Havuzda olmayan konuda yanıt "Genel bilgi" etiketiyle gelir; kaynak uydurulmaz; doz sorusunda kaynaksız sayı verilmez
- [x] Aynı makale iki farklı bağlantıdan gelirse tek kayıt olur
- [x] Lisans alanı boş olan kaynak tam metinle değil yalnızca üst veri ve bağlantıyla kaydedilir

## Ayrıntılı kapsam
Not: Aşağıdaki 4. kural güncellendi. Havuzda karşılık yoksa Sigi tahmin yürütmez, ama genel bilgisini "Genel bilgi" etiketiyle ayrı sunabilir; kaynak gösterme kuralı yalnızca "Kaynaklı" bölüm için geçerlidir.

# Faz: Ortak Bilgi Havuzu (Global RAG) ve Admin Veri Besleme

## Amaç
Yönetici (admin) ve yetkili hesapların sohbet veya yönetim paneli üzerinden yüklediği bilimsel PDF, makale bağlantısı ve ders notlarının güvenli şekilde taranarak **tüm kullanıcıların Sigi sohbetlerinde yararlanabileceği ortak bilgi havuzuna (`kapsam: genel`)** aktarılmasını sağlamak. Kişisel çalışma dosyalarıyla ortak havuzu kesin olarak ayırmak.

## Temel Kurallar
1. **Erişim İzolasyonu (`kapsam`):**
   - `genel`: Tüm kullanıcıların Sigi sorgularında aranabilir (yalnızca `onayli` kayıtlar).
   - `kisisel`: Yalnızca dosyayı yükleyen `kullanici_id` için aranabilir; başka hiçbir kullanıcıya gösterilmez.
2. **Yetki Kontrolü:**
   - Yalnızca `admin` / yetkili rol doğrudan `kapsam: genel` ve `dogrulama_durumu: onayli` kaydı ekleyebilir.
   - Standart kullanıcıların paylaştığı makale/dosyalar ortak havuza önerildiğinde `dogrulama_durumu: inceleme_bekliyor` olarak kuyruğa düşer.
3. **Güvenlik, PII ve Telif Kontrolü:**
   - Yüklenen her PDF/metin/bağlantı parçalanmadan önce `PII` (kişisel/hasta verisi) ve uygunsuz içerik (küfür, argo, şiddet, müstehcenlik) taramasından geçer.
   - Açık lisanslı veya eğitim amaçlı kullanım hakkı doğrulanmayan telifli ticari kitap/ders notları `genel` havuza aktarılmaz.
4. **Kaynak Gösterme ve Uydurma Önleme:**
   - Sigi, `genel` havuzdan çektiği her bilgi parçasının kaynağını (`baslik`, `kaynak_url`, `brans`) yanıtında referans gösterir; havuzda karşılığı yoksa tahmin yürütmez.

## Veri Şeması (Veritabanı / Vektör İndeks)
Her metin parçası (`chunk`) şu üst verilerle (`metadata`) saklanmalıdır:
- `schema_version`: `"1.0"`
- `document_id`: benzersiz doküman kimliği
- `chunk_id`: parça numarası
- `kapsam`: `"genel"` | `"kisisel"`
- `kullanici_id`: yükleyen kullanıcı kimliği
- `dogrulama_durumu`: `"onayli"` | `"inceleme_bekliyor"` | `"reddedildi"`
- `brans`: `["medicine", "nursing", "pharmacy", "midwifery", "dentistry"]`
- `kaynak_turu`: `"pdf"` | `"makale_url"` | `"slayt"` | `"bilgi_karti"`
- `kaynak_url` / `lisans_notu`: kaynak bağlantısı ve lisans durumu
- `icerik`: metin parçası

## RAG Sorgu Filtresi (Sigi Arama Kuralı)
Kullanıcı Sigi'ye soru sorduğunda arama sorgusu **zorunlu olarak** şu filtreyle çalışır:
- `(kapsam == "genel" AND dogrulama_durumu == "onayli")`
- `OR (kapsam == "kisisel" AND kullanici_id == aktif_kullanici_id)`

## Kabul Kriterleri (Tamamlanma Kontrol Listesi)
- [x] Admin sohbetten veya panelden PDF/bağlantı eklediğinde `kapsam: genel` ve `dogrulama_durumu: onayli` olarak parçalanıp vektör veritabanına yazılıyor.
- [x] Standart bir kullanıcı aynı konuda Sigi'ye soru sorduğunda, adminin eklediği `genel` kayıttan kaynak göstererek yanıt alabiliyor.
- [x] Standart bir kullanıcının kendi yüklediği `kisisel` dosya, başka bir kullanıcının Sigi sorgusunda kesinlikle dönmüyor.
- [x] `inceleme_bekliyor` durumundaki kayıtlar onaylanmadan `genel` yanıtlarda kesin bilgi gibi sunulmuyor.
- [x] `PII` veya yasaklı kelime içeren dosyalar havuza eklenmeden reddediliyor ve kullanıcıya gerekçe bildiriliyor.

## Bitti ölçütü
Kişisel dosya başka kullanıcıya dönmez; genel yanıtlar kaynak gösterir; PII veya yasaklı içerikli dosya havuza girmez.

## Kapanış
- [ ] Testler yerelde ve CI'da geçti (yerel test, tip denetimi, lint ve gizli anahtar taraması geçti; CI bu makinede yok)
- [x] `docs/kararlar.md` güncellendi
- [x] Commit atıldı
- [ ] `faz-07` etiketi ve GitHub push ayrı onay bekler
