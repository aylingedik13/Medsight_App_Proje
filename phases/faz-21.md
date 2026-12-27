# Faz 21: Entegrasyon ve yayın

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: Faz 20

## Yapılacaklar
- [ ] Güvenlik, erişilebilirlik ve performans denetimi
- [ ] Aydınlatma metni, açık rıza, kullanım koşulları (hukukçu onaylı)
- [ ] Uygulama içi abonelik, yedekleme ve geri yükleme tatbikatı, izleme
- [ ] EAS derlemeleri ve mağaza kontrol listesi
- [ ] Uçtan uca testler, mobil ve tarayıcı performansı, kademeli yayın
- [ ] Maliyet: canlı sağlayıcı panellerinde tavan ve uyarılar ayarlı; harcama göstergesi çalışıyor
- [ ] Maliyet felaket testi: bot saldırısı ve döngü senaryosunda tavan ve kill switch devreye girer

## Mobil adımlar
- [ ] EAS Build, TestFlight ve Google dahili test, mağaza kontrol listesi.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [ ] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [ ] Yedekten geri dönüş
- [ ] Abonelik iptali/iadesi
- [ ] Eski istemci sürümü
- [ ] Tavanı aşan harcama simülasyonunda ücretli özellikler kapanır

## Ayrıntılı kapsam
Tam Entegrasyon, Performans ve Yayın Hazırlığı: Tüm modüllerin uçtan uca testleri, mobil/tarayıcı performansı, çevrimdışı/hata senaryoları ve kademeli yayın hazırlığı tamamlanır.

## Bu faza eklenen maddeler
Hata/Çevrimdışı Dayanıklılık ve Veri Şeması Sürümleme
Bu faz, uygulamanın internet kesintilerinde veya gelecekteki güncellemelerde veri kaybı yaşatmadan kararlı çalışmasını sağlar.
[ ] Çevrimdışı (Offline) ve Bağlantı Kopması Yönetimi: İnternet bağlantısı koptuğunda veya sunucuya ulaşılamadığında kullanıcıya boş ekran ya da teknik hata kodu yerine sade, anlaşılır bir uyarı bandı ve "Tekrar Dene" butonu gösterilir.
[ ] Zaman Aşımı (Timeout) ve Taslak Koruma: Yavaş ağlarda istek zaman aşımına uğrarsa kullanıcının yazdığı vaka yorumu, not, ilan açıklaması veya mesaj kaybolmadan yerel taslak olarak korunur ve bağlantı geldiğinde gönderilmeye hazır tutulur.
[ ] Önbellekten Okuma Modu: Bağlantı yokken daha önce görüntülenmiş ders notları, slayt özetleri ve kayıtlı çalışma materyalleri yerel önbellekten salt okunur biçimde açılmaya devam eder.
[ ] Veri Şeması Sürümleme (Schema Versioning): Vaka (data/cases/), ders notu, slayt özeti ve referans kayıtlarının JSON/veritabanı yapısında schema_version (örneğin "1.0", "1.1") alanı zorunlu tutulur.
[ ] Geriye Dönük Uyumluluk ve Veri Göçü (Migration): İleride vaka veya not şemalarına yeni alanlar eklendiğinde eski kayıtlar ve kullanıcı taslakları bozulmadan okunur; şema değişiklikleri için geriye dönük uyumlu dönüşüm (migration) kuralları ve varsayılan değerler tanımlanır.


## Bitti ölçütü
Açık kritik bulgu yoktur.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [ ] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-21` etiketi, GitHub push

## Ek: Burs verenler (Fırsatlarım içinde)
- [ ] Fırsatlarım ekranında "Burs verenler" bölümü ekle.
- [ ] Doğrulanmış kurum kartı: kurum adı, kısa tanım, başvuru koşulları, resmî sayfa bağlantısı.
- [ ] Başvuru kurumun kendi sitesinde yapılır. Uygulama öğrenci bilgisi toplamaz, öğrenci profili oluşturmaz.
- [ ] Doğrulanmamış kurum yayınlanmaz. Sponsorlu içerik etiketsiz çıkmaz. Mevcut Fırsatlarım kuralları geçerli.
- [ ] Bağış toplama, para aracılığı ve ödeme yok. Yalnızca resmî kurum sayfasına bağlantı verilebilir.
- [ ] Başlangıçta sahte (mock) kurum kataloğu kullan. Gerçek kurum listesi sonra eklenecek.
- [ ] Tasarımdaki Fırsatlarım ekranına uy, "Tümü" varsayılanı ve süzgeçsiz yapı korunsun.

## Ek 2: Fırsat tarama hattı (sahte arama ile)

### Kapsam
- [ ] Fırsat kapsamı: burs ve staj dışında konferans ve etkinlik (yurt içi ve yurt dışı), hackathon ve yarışma, sağlık teknolojisi ve dijital sağlık girişim programları, yapay zekâ ve sağlık buluşmaları, araştırma ve hibe, değişim ve gönüllülük, kurs ve eğitim ve benzer alanları kapsayan konular.
- [ ] Bunlar yalnızca kart etiketi olsun, ekranı daraltan süzgeç olmasın. Kartta ülke veya "çevrimiçi", tarih, ücret durumu ve son başvuru görünsün.
- [ ] Fırsat ve haber ayrımı: başvuru, kayıt veya son tarih varsa Fırsat, yoksa Haber.Haber daha geniş çaplı taransın ve sağlıkla ilgili kapsayıcı haberler olsun.
- [ ] Mevcut Fırsatlarım kuralları geçerli: doğrulanmamış içerik yayınlanmaz, sponsorlu içerik etiketsiz çıkmaz, "Tümü" varsayılan kalır.

### Takip ve tarama
- [ ] Kullanıcının seçtiği bölüm ve branşa göre fırsat takibi.
- [ ] Tarama hattı: zamanlanmış iş, arama sağlayıcısı adapter arkasında. Şimdilik sahte (mock) arama sonuçları kullan. Gerçek Brave bağlantısı bu fazda YOK.
- [ ] Arama sorguları bölüm ve branşa göre, Türkçe ve İngilizce, yukarıdaki tüm kategorileri kapsasın.
- [ ] Tarama sıklığı ayarlanabilir olsun: varsayılan günde 1-2 kez, istenirse saatlik. Sıklık ne olursa olsun günlük ve aylık maliyet tavanı geçilmesin, tavanda tarama dursun.
- [ ] Değişiklik kontrolü: içerik değişmediyse yeniden işleme ve ücret yok.
- [ ] Birden fazla arama sağlayıcısı eklenebilsin (adapter). Aynı fırsat birden çok kaynaktan gelirse tek karta insin.
- [ ] Günlük ve aylık maliyet tavanı alanı hazır olsun, mevcut tavana bağlansın.

### Doğrulama ve yayın
- [ ] Bulunanlar doğrudan yayınlanmasın, "aday havuzu"na düşsün.
- [ ] Doğrulama: resmî alan adı (.gov.tr, .edu.tr, tanınmış vakıf ve dernek), başvuru tarihi var mı, para isteniyor mu. Para isteyen veya şüpheli ilan yayınlanmaz, teyit edilsin.
- [ ] Sahte (predatory) konferans filtresi: düzenleyen tanınmış kurum mu, resmî veya tanınmış site mi, yayın ücreti veya acele baskısı var mı. Şüpheli olan yönetici onayı olmadan yayınlanmaz.
- [ ] Belirsiz veya şüpheli aday yönetici onay kuyruğuna düşsün. Onaylanmadan yayın yok.
- [ ] Yayın kartında yalnızca başlık, kısa özet, kaynak ve resmî bağlantı. Tam metin kopyalanmaz.
- [ ] Aynı fırsat iki kez eklenmesin. Süresi geçen işaretlensin.
- [ ] Bildirim yalnızca yeni ve kullanıcının bölüm/branşına uyan fırsat için gitsin.

## Ek 3: Tema, düğmeler ve ekran durumları

### Düğmeler
- [ ] Tek düğme sistemi: ana, ikincil, tehlikeli, devre dışı ve yükleniyor durumları. Tüm ekranlarda aynı bileşen kullanılsın, tekrarlı düğme kodu kalmasın.
- [ ] Basma geri bildirimi olsun. İşlem sürerken çift basma engellensin.
- [ ] Dokunma alanı en az 44 piksel olsun. Küçük ekranda düğmeler taşmasın.
- [ ] Giriş ekranındaki iki "Giriş yap" düğmesi sorununu düzelt: tek ana düğme, "Kayıt ol" ve "Telefon" ikincil.

### Tema
- [ ] Açık, koyu ve "sistemi izle" seçenekleri olsun. Seçim kalıcı olsun.
- [ ] Renkler yalnızca tema token'larından gelsin. Koda yazılmış sabit renk kalmasın, varsa token'a taşı.
- [ ] Yazı ve düğme renklerinin kontrastını ölç (WCAG AA hedefi), koyu temada zayıf olanları düzelt.
- [ ] Yazı boyutu büyütülünce taşma olup olmadığını kontrol et.

### Ekran durumları
- [ ] Boş, yükleniyor ve hata durumları için ortak bileşenler: liste boşken açıklama ve yönlendirme, yüklenirken iskelet, hata olunca "Tekrar dene".
- [ ] "Bağlantı yok" uyarısı her ekranda aynı görünsün ve anlaşılır olsun.
- [ ] Giriş hata mesajları ayrılsın: şifre yanlış, doğrulama kodu yanlış, hesap bulunamadı. Hesabın var olup olmadığı dışarıya ele verilmesin.

## Ek 4: Haber ve fırsat bildirimlerini ayır

- [ ] Önce mevcut durumu kontrol et: haber ve fırsat bildirimleri ayrı mı, birleşik mi? Birleşikse ayır.
- [ ] Ayrı bildirim kanalı ve kategorisi: "Haberler" ve "Fırsatlar".
- [ ] Ayarlar'da iki ayrı anahtar: haber bildirimleri, fırsat bildirimleri. Biri kapalıyken diğeri çalışsın.
- [ ] Yinelenme kontrolü ayrı tutulsun: aynı haber veya aynı fırsat iki kez bildirilmesin.
- [ ] Bildirime basınca doğru ekrana gitsin: haber Haberler'e, fırsat Fırsatlarım'a, ilgili karta.
- [ ] Her tür için günlük üst sınır ve sessiz saatler olsun.
- [ ] Fırsatlarda ayrıca son başvuru hatırlatması (örnek: son tarihe belirli gün kala), süresi geçmiş fırsat için bildirim gitmesin.
- [ ] Bildirim yalnızca kullanıcının bölüm ve branşına uyan içerik için gitsin.
- [ ] İzin verilmezse listeler açık kalsın, ayarlarda "bildirim izni kapalı" bilgisi görünsün.
- [ ] Testler: iki tür ayrı çalışıyor, birini kapatınca diğeri etkilenmiyor, yinelenme kuralı her türde geçerli.

## Ek 5: Dil seçimi ve çok dilli yapı

- [ ] Ekrandaki TR/EN düğmesini kaldır. Dil seçimini Ayarlar içine taşı ("Dil").
- [ ] İlk açılışta telefonun diline bak, desteklenmiyorsa İngilizceye düş. Kullanıcı sonra değiştirebilsin, seçim kalıcı olsun.
- [ ] Tüm metinler i18n dosyalarından gelsin. Yeni dil eklemek için yalnızca yeni dil dosyası yeterli olsun, koda dokunmak gerekmesin.
- [ ] Çevrilmemiş metin için güvenli yedek: seçilen dilde yoksa İngilizce, o da yoksa Türkçe göster. Boş veya anahtar adı görünmesin.
- [ ] Sağdan sola yazılan diller için yerleşim desteğini hazırla (eklenecek ilk RTL dile kadar kapalı kalabilir).
- [ ] Tarih, sayı ve para birimi biçimleri seçilen dile ve bölgeye göre gösterilsin.
- [ ] Sigi, kullanıcının seçtiği dilde cevap versin. Kaynak başka dildeyse cevabı kullanıcının dilinde özetlesin ve kaynağın dilini belirtsin.
- [ ] Tıbbi terimlerin yanında gerektiğinde Latince veya orijinal adı gösterilsin.
- [ ] Tam desteklenen diller (başlangıçta TR ve EN) ile "deneysel" etiketli diller ayrılsın. Deneysel dilde bir uyarı gösterilsin.
- [ ] Hukuki metinler (gizlilik, rıza, kullanım şartları) ve "uzman onaylı" etiketli içerik makine çevirisiyle otomatik başka dile çevrilmesin. Yalnızca insan ve uzman onayından geçen çeviri gösterilsin, yoksa orijinal dil ve bir bilgi notu çıksın.
- [ ] Testler: dil değişince metinler değişiyor, eksik çeviri yedeğe düşüyor, Sigi seçilen dilde cevap veriyor (sahte yanıtla).
- [ ] Dil sırası notu: önce TR ve EN tam destek. İlk genişleme adayları: İspanyolca, Arapça, Fransızca, Portekizce. Sonra: Hintçe, Çince, Rusça, Almanca, Endonezce. Her yeni dilde çeviri kalitesi, tıbbi terim doğruluğu ve ülkenin veri ve sağlık içeriği kuralları ayrıca kontrol edilir. Bu fazda yalnızca altyapı kurulur, yeni dil eklenmez.
- [ ] Giriş ve kayıt ekranında küçük bir dil seçici (küre simgesi) olsun, büyük TR/EN düğmesi olmasın. Giriş yapmadan dil değiştirilebilsin.
- [ ] Ayarlar > Dil listesinde desteklenen diller seçilebilir olsun, planlanan diller "Yakında" etiketiyle pasif görünsün.

## Ek 6: Ayarlar ekranı düzeni

- [ ] Menüdeki ve ekrandaki dil (TR/EN) ve tema (Koyu) düğmelerini kaldır. Hepsi Ayarlar içine taşınsın.
- [ ] Ayarlar bölümleri: Görünüm (tema, yazı boyutu), Dil (uygulama dili, Sigi cevap dili), Bildirimler (Haberler ve Fırsatlar ayrı anahtar, sessiz saatler), Gizlilik, Hesap ve güvenlik (şifre, 2FA, kurtarma kodları), Pro ve kota, Hakkında.
- [ ] Ek 3 (tema), Ek 4 (bildirimler) ve Ek 5 (dil) ayarları bu ekranda toplansın, ayrı yerlerde tekrar etmesin.
- [ ] Ayar değişiklikleri hemen uygulansın ve kalıcı olsun.
- [ ] Ayarlar ekranı açık ve koyu temada, küçük ekranda ve büyük yazı boyutunda taşmadan görünsün.
- [ ] Testler: her ayar değişince doğru uygulanıyor, uygulama yeniden açılınca korunuyor.