# Kararlar

| Tarih | Faz | Karar | Gerekçe |
|---|---|---|---|
| 2026-12-19 | 07 | Sigi havuzda yoksa genel bilgisiyle yanıt verebilir, ama "Genel bilgi" etiketiyle; kaynaklı ve kaynaksız bölümler ayrı | Yararlılık ve dürüstlük birlikte |
| 2026-12-19 | 07 | Toplu alım DergiPark OAI-PMH ve bağlantı listesiyle; otomatik teyitten geçen `onayli` | Elle yükleme çok uzun sürer |
| 2026-12-19 | 13 | Vaka örnekleri havuzdaki vaka raporlarından taslak üretilir, uzman onayıyla yayınlanır | Uydurma vaka riski |
| 2026-12-19 | 08-10 | Kullanıcı katkısı, toplu yükleme ve arama modu ayrı fazlar; yabancı bilimsel kaynaklar izin listesiyle | Kalite ve lisans kontrolü |
| 2026-12-19 | 00,03,05,09,10,13,20,21 | Maliyet kontrolü: kota, tavan, kill switch, kuru çalıştırma | Sürpriz fatura olmasın |
| 2026-12-22 | 00 | Docker imajları sabitlendi: `pgvector/pgvector:0.8.7-pg18`, `redis:8.12.2-alpine`; Postgres 18 birimi `/var/lib/postgresql` | Yeniden üretilebilir yerel ortam |
| 2026-12-22 | 00 | Kayıtlarda `schema_version` zorunlu; şu an yalnızca `1` kabul edilir | İleride şema değişince eski kayıt ayırt edilir |
| 2026-12-22 | 00 | Geliştirme ve üretim LLM anahtarları ayrı; geliştirme tavanı 5 USD, üretim 50 USD; ücretli özellikler varsayılan kapalı | Geliştirme anahtarı üretim bütçesini harcayamaz |
| 2026-12-22 | 00 | `packages/core` içindeki önceki kural taslakları duruyor; yeni şemalar `packages/shared` içinde | Faz 00 iskeleti mevcut çekirdek testleri silmez |
| 2026-12-23 | 01 | Çekmece, faz listesi ile yeni menü görsellerinin birleşimidir: Kataloglar durur; maddeler ÖĞREN / PRATİK / KİŞİSEL / GÜNCEL gruplarındadır; profil, Sigi kotası yer tutucusu, Ayarlar, dil ve tema altta yer alır | Faz maddeleri eksilmesin, güncel görsel dil kullanılsın |
| 2026-12-23 | 01 | Koyu tema lacivert `#0A192F` / `#112240` tabanlıdır; vurgu teal | Plan ve yeni koyu menü görseli uyumlu |
| 2026-12-23 | 01 | Alt gezinme yeni Ana sayfa görseline göredir: Ana sayfa, Keşfet, Sigi, Notlarım, Profil. Yazılı tarifteki Ara, Keşfet’e karşılık gelir; Kamera ve Beğeni sonraki faz içeriğidir | Görseller Faz 01 akışının güncel kaynağı |
| 2026-12-23 | 01 | İlk açılışta dil, ardından görsellerdeki lisans/önlisans listesi, arama ve “Listede yok, ekle” vardır. Diş Hekimliği seçim listesindedir; ilk sürüm branş kararı hâlâ açıktır | 2 yıllık programlar dışarıda kalmasın |
| 2026-12-23 | 01 | Kataloglar menüde durur; içeriği `docs/acik-konular.md` içinde açıktır | Faz 01 madde listesi korunur |
| 2026-12-23 | 02 | Kayıt 18+ beyanı ister; yaş politikası `docs/acik-konular.md` içinde hâlâ açıktır | Faz 02 kimlik akışı yaş kararı olmadan durmasın |
| 2026-12-23 | 02 | Branş seçimi Tıp, Hemşirelik, Eczacılık, Ebelik olarak durur; ilk sürümde hangilerinin açılacağı açıktır | Faz 02 kişiselleştirme için dört branş yeter |
| 2026-12-25 | 02 | Branş seçimi iki kademelidir: kategori, sonra veri dosyasındaki aktif kayıt. Kullanıcı ve diğer tablolar branşa adla değil kimlikle bağlanır. Listede yoksa öneri kaydedilir, yönetici onaylayınca listeye girer | Sabit dört madde yetersiz; katalog yönetici ekranından güncellenir |
| 2026-12-23 | 02 | Kullanıcı adı yalnızca ASCII; Türkçe I/İ/ı/i reddedilir, ayrılmış adlar alınamaz | Büyük/küçük harf ve Türkçe i belirsizliğini keser |
| 2026-12-23 | 02 | SMS yerelde mock; ücretli SMS varsayılan kapalı. Docker yokken kimlik bellek deposunda çalışır; Postgres şemasında kullanıcı adı benzersizdir | Yerel geliştirme ve maliyet kuralı |
| 2026-12-23 | 02 | Web oturumu HttpOnly çerezde, native token SecureStore içindedir. Admin rolü sunucuda tutulur ve 2FA açılmadan admin yapılamaz | İstemci rol bilgisine güvenilmez |
| 2026-12-23 | 02 | Profil sayıları sosyal faz gelene kadar 0 yer tutucudur; akademik çip beyanın doğrulanmadığını söyler | Tasarım korunur, sahte sosyal veri üretilmez |
| 2026-12-25 | 02 | 400 px altı genişlikte profil eylem düğmeleri alt alta dizilir; %200 yazıda üst çubuk başlığı ve alt gezinme etiketleri tek satırda kısalır | Dar ekranda düğmeler üst üste binmesin, metin taşmasın |
| 2026-12-25 | 03 | PII taraması fail-closed: OCR/yüz belirsiz veya servis çökükse yayın yok; gerekçede yalnızca kategori döner | Filtre her kimliği yakalayamaz; belirsizde engelle |
| 2026-12-25 | 03 | OCR ve yüz tespiti yerelde mock adapter; ücretli çağrılar tek maliyet sarmalayıcısından geçer | Sağlayıcı seçilmeden yurt dışı işleme yok; maliyet kuralı |
| 2026-12-25 | 03 | Denetim kaydı takma kimlikle append-only; UPDATE/DELETE bellek deposunda ve Postgres tetikleyicisinde yasak | Silme hakkı ile değişmez kayıt çelişkisini takma kimlikle sınırlar |
| 2026-12-25 | 03 | NC ve belirsiz lisans yayın kapısından geçmez; kaynak bağlantısı zorunlu | Ücretli uygulama varsayımı netleşene kadar fail-closed |
| 2026-12-25 | 03 | Kota sayıları yapılandırmadan okunur; Pro bayrağı sunucuda tutulur, istemciye güvenilmez | Pro kotaları açık konuda; varsayılan ücretsiz limit |
| 2026-12-25 | 03 | Tavan %50/%80/%100 yönetici bildirimi bellek listesindedir; %100 kill switch ücretli çağrıları kapatır | Sağlayıcı paneli tavanı ayrıca gerekir; koda tek başına güvenilmez |
| 2026-12-25 | 04 | Not kasası cihazda AES-256-GCM ile şifrelenir; anahtar SecureStore’dadır. Web’de çevrimdışı kasa yoktur | Açık konu: web’de kasa yok; depoda düz metin not durmaz |
| 2026-12-25 | 04 | `schema_version` sayısal kalır: eski not `1`, güncel kasa kaydı `2`. Göç varsayılan başlık, sabitleme ve etiket doldurur | Faz 00 sayısal sürüm kararı bozulmasın; eski kayıt açılsın |
| 2026-12-25 | 04 | İki cihaz aynı notu düzenlerse sunucu yüksek revizyonu tutar, diğer kopya çakışma kaydı olur | Sessiz üzerine yazma veri kaybettirir |
| 2026-12-25 | 04 | Bağlantı kopunca tam ekran hata yerine bant ve “Tekrar Dene” gösterilir; önceden açılan not/özet şifreli önbellekten salt okunur açılır | Faz 04 çevrimdışı dayanıklılık |
| 2026-12-25 | 04 | Ekran görüntüsü engeli iOS/Android’de en iyi çabadır; web’de uygulanmaz | Açık konu: koruma tam değildir |
| 2026-12-25 | 05 | Sigi yerelde mock LLM kullanır; atıf yalnızca izinli katalogdaki onaylı kayıttan gelir. Canlı DOI çözümlemesi sağlayıcı seçilene kadar yapılmaz | Uydurma DOI üretmemek için |
| 2026-12-25 | 05 | Sohbet ve yönetici dosya adayı `inceleme_bekliyor` girer; otomatik `onayli` yoktur. Görseldeki “onaylı” durumu insan onayından sonra gelir | Faz 05 onay kuralı görselden önceliklidir |
| 2026-12-25 | 05 | Kişisel dosyadan üretilen yanıt önbelleğe alınmaz ve başka kullanıcıya gitmez. Sık sorulan genel yanıtlar önbelleğe alınır | Kişisel içerik sızmasın |
| 2026-12-25 | 05 | Acil durumda simülasyon durur ve 112 yönlendirmesi kota veya sağlayıcı kesintisinde de çalışır | Güvenlik, kota kuralından önce gelir |
| 2026-12-25 | 05 | “3D’de göster” ve “Özetle” düğmeleri görselde durur; içerikleri sonraki fazdadır. “Soru üret” Faz 05’tedir | Yalnızca açık fazın kapsamı |
| 2026-12-25 | 05 | Web araması Pro ve Faz 10’a bırakıldı; düğme ücretli özelliğin kapalı olduğunu söyler | Arama sağlayıcısı açık konu |
| 2026-12-25 | 06 | Sohbet ve paylaşım adayı her zaman `inceleme_bekliyor` girer; otomatik onay yoktur. Onay ve red yalnızca yöneticidedir | Açık konu: sohbetten kayıt yanlış veya kişisel olabilir |
| 2026-12-25 | 06 | İnceleme, kalite denetimi ve referans yenileme web panelinde yöneticidedir. Mobilde kullanıcı yalnızca kendi öneri durumunu görür | Faz 06 mobil adımı |
| 2026-12-25 | 06 | Çelişki, çift kayıt, kırık bağlantı, geri çekilme, eski yıl, eksik DOI/PMID ve geçersiz lisans işaretlenir; işaretli kayıt Sigi yanıtına girmez | Saatlik öz-denetim doğruluğu garanti etmez; insan onayı durur |
| 2026-12-25 | 06 | DOI/PMID uydurulmaz. Kimlik yoksa kayıt `missing_citation_id` ile işaretlenir ve yanıtta kullanılmaz | Faz 05 uydurma DOI yasağı |
| 2026-12-25 | 06 | Kullanıcı katkısı, rıza ve ayıklama Faz 08’dedir. Faz 06 yalnızca sohbet/paylaşım adayı, durum ve kalite incelemesini ekler | Yalnızca açık fazın kapsamı |
| 2026-12-25 | 06 | Docker yokken havuz bellek deposundadır; `0005_pool_quality` göçü origin, kalite işareti, inceleme notu ve son kontrol zamanını ekler | Yerel ortamda Postgres zorunlu değil |
| 2026-12-25 | 07 | Yönetici yüklemesi teyitten geçerse `genel` ve `onayli` olur; teyit kalırsa `inceleme_bekliyor`. Standart kullanıcı adayı otomatik onaylanmaz | Faz 07 görseli ve otomatik teyit kuralı, Faz 05’teki her aday bekler kararını yönetici yolu için günceller |
| 2026-12-25 | 07 | Vektör arama bellekte, şema `0007_rag` ile durur. Filtre sunucudadır: onaylı genel veya yükleyenin kişisel parçası | Docker yokken pgvector ayağa kalkmaz; istemci rolü aramayı değiştiremez |
| 2026-12-25 | 07 | DOI ve DergiPark OAI-PMH yerelde mock’tur. Toplu iş kuru çalıştırma maliyeti gösterir; bir kaynağın hatası diğerlerini durdurmaz | Canlı ağ ve ücretli çağrı sağlayıcı seçilene kadar kapalı |
| 2026-12-25 | 07 | Lisans boşsa tam metin saklanmaz, yalnızca üst veri ve bağlantı kalır. NC lisans genel havuza girmez | Ücretli uygulama kararı açık; fail-closed |
| 2026-12-25 | 07 | Kişisel parçalar hesap anonimleşince bellek indeksinden silinir. Yönetici yükleme ve onayı append-only denetim kaydına yazılır; 2FA yoksa yönetici işlemi yoktur | Silme hakkı ve değişmez kayıt takma kimlikle sınırlı kalır |
| 2026-12-25 | 07 | Yükleme paneli web’de Sigi ekranındadır. Mobilde kaynak ve “inceleme bekliyor” etiketi görünür; gerçek cihaz ve EAS bu makinede doğrulanmaz | Faz 07 mobil adımı |
| 2026-12-25 | 08 | Kullanıcı katkısı açık rıza ister; kişisel kopya kalır, ayrı kopya karantinaya alınır. Rıza yoksa tarama ve karantina yoktur | Kişisel dosyalar kendiliğinden taranmaz |
| 2026-12-25 | 08 | Ayıklama yerelde kural hattıdır; çıktı `öner` / `reddet` / `insan_incelemesi` olur, kayıt `inceleme_bekliyor` kalır. Asistan `onayli` yapamaz | İnsan onayı ve maliyet kuralı |
| 2026-12-25 | 08 | Havuza tam metin yerine `bilgi_karti` girer. PII gerekçesinde yalnızca kategori söylenir. Telifli ders kitabı veya slayt `onayli` olamaz | Fail-closed gizlilik ve telif |
| 2026-12-25 | 08 | Aynı dosyanın bekleyen önerisi ve günlük katkı sınırı vardır. Geri çekilince havuz parçaları indeksten silinir | Tekrar gönderim ve silme hakkı |
| 2026-12-25 | 08 | `/havuza-oner` rıza ister; `/havuz-isle` yalnızca 2FA’lı yöneticidedir. Gerçek cihaz ve EAS bu makinede doğrulanmaz | Faz 08 sohbet komutları |
| 2026-12-26 | 02 | Kimlik deposu varsayılanı Postgres’tir. `ADMIN_EMAIL` ile eşleşen hesap 2FA kurulunca yönetici olur; e-posta koda yazılmaz ve loglanmaz | Hesaplar süreç yeniden başlayınca kaybolmasın; ilk yönetici ortamdan gelsin |
| 2026-12-26 | 07 | Geçici yönetici yükleme: ilk kullanıcı (sahip) için açık; kapatma kararı sonra. Bayrak: SIGI_ADMIN_POOL_UPLOAD. | İlk sahip kurulumu |
| 2026-12-26 | 09 | Toplu alım kuru çalıştırma ve açık onay olmadan başlamaz; bütçe tavanı 30 USD, kayıt başı tahmini 0,002 USD | Maliyet kuralı ve sürpriz fatura yasağı |
| 2026-12-26 | 09 | PMC, Europe PMC, WHO, CDC, NIH ve DergiPark yerelde mock katalogdur; canlı ağ sağlayıcı seçilene kadar kapalı | teknoloji.md mock kuralı |
| 2026-12-26 | 09 | Lisansı belirsiz kayıt havuza girmez, ayrı listede durur. NC lisans reddedilir. Paywall yalnızca üst veri ve bağlantı bırakır | Ticari kullanım açık; fail-closed lisans |
| 2026-12-26 | 09 | Çok dilli arama yerel eşanlam ve mock embedding ile yapılır; Türkçe soruya İngilizce kaynak `Çeviri özeti` etiketiyle gelir | Canlı embedding sağlayıcısı yok |
| 2026-12-26 | 09 | İlk toplu alım hemşirelik ve en fazla 200 kayıttır; otomatik teyitten geçen `onayli` olur, her 10. kayıt örneklenir | Küçük başla, sonra genişlet |
| 2026-12-26 | 09 | Gerçek cihaz ve EAS bu makinede doğrulanmaz | Faz 09 mobil adımı |
| 2026-12-26 | 10 | Web arama sağlayıcısı Brave Search API’dir. Google Custom Search yeni müşteriye kapalı ve 1 Ocak 2027’de kapanır; Bing Web Search API emekli. Canlı çağrı `SEARCH_PROVIDER=mock` iken kapalıdır | Faz 10 sağlayıcı seçimi; yerelde mock kuralı |
| 2026-12-26 | 10 | Arama sırası havuz, bilimsel arama, web. Bilimsel arama ücretsiz ve otomatik; web önce onay ister. Ücretsiz günlük web kotası 0, Pro 10 (Pro kotası hâlâ açık konu) | Maliyet kuralı ve varsayılan kapalı ücretli özellik |
| 2026-12-26 | 10 | Brave ham sonuçları yalnızca kısa ömürlü bellek önbelleğinde tutulur; kalıcı SERP deposu yoktur. Canlı anahtar ve panel tavanı olmadan web araması açılmaz | Sağlayıcı koşulları ve maliyet kuralı |
| 2026-12-26 | 10 | Arama sorgusundan TCKN, telefon, e-posta ve hasta adı çıkarılır; kimlik bilgisi sağlayıcıya gitmez. Forum, reklam ve satış sayfası elenir | PII ve güven katmanı |
| 2026-12-26 | 10 | Web’de bulunan kaynak rıza ile Faz 08 incelemesine gider; otomatik `onayli` yoktur. Gerçek cihaz ve EAS bu makinede doğrulanmaz | Faz 10 havuz önerisi |
| 2026-12-26 | 10 | Canlı web arama sağlayıcısı Brave Search; Google Custom Search yeni müşteriye kapalı ve 1 Ocak 2027'de kapanıyor. Web araması varsayılan kapalı, açılınca onay ister. Ücretsiz günlük web kotası 0, Pro 10 (geçici). | Faz 10 arama sağlayıcısı ve kota |
| 2026-12-26 | 11 | Slayt özeti yerelde kural hattıdır; model çağrısı maliyet sarmalayıcısından geçer ve ücret 0’dır. Canlı LLM açılmadan özet üretilir | Ücretli özellik varsayılan kapalı; özet kuyrukta iptal edilebilir |
| 2026-12-26 | 11 | Ders dosyası kişisel kalır ve havuza kendiliğinden girmez. PII varsa özet üretilmez. Parolalı, çok büyük veya metinsiz PDF reddedilir | Telif ve gizlilik fail-closed; sohbetten havuz onayı Faz 06/08’de durur |
| 2026-12-26 | 11 | Hızlı kontrol kartları ve kilit kavramlar Notlarım’dan açılır. Aralıklı tekrar “bugün N kart” bildirimi kapatılabilir. 3D sahne işaretleri kart olur; sahnenin kendisi Faz 12’dedir | Yalnızca açık fazın kapsamı |
| 2026-12-26 | 11 | Gerçek cihaz ve EAS bu makinede doğrulanmaz. Aydınlık/karanlık ve %200 yazı yerleşimi token’larla kurulur | Faz 11 mobil adımı |
| 2026-12-26 | 12 | 3D stüdyo yalnızca lisanslı doğrulanmış glTF şemasını açar. Eşleşme yoksa sahne açılmaz; fotoğraftan uydurma mesh üretilmez | Telif ve uydurma 3D yasağı |
| 2026-12-26 | 12 | WebGL yokken veya zayıf cihazda 2D yedek görünüm kullanılır. three/expo-gl gerçek cihazda 30 fps ölçülmeden varsayılan yapılmaz | Performans hedefi ve bu makinede cihaz yok |
| 2026-12-26 | 12 | Kalp modeli MEDSIGHT eğitim şemasıdır, lisans CC0-1.0. Katman, opaklık, iğne ve sahne kaydı sahibine aittir | Lisans kaydı kuralı |
| 2026-12-26 | 12 | Sigi yanlış yanıtta konu eşleşirse ilgili sahneyi açar. Slayt özeti, kart ve terim seçimi Faz 11 hattını kullanır; her madde sayfaya bağlıdır | Faz 12 kapsamı mevcut özet hattını yeniden kullanır |
| 2026-12-26 | 13 | 2D-to-3D deneyseldir: kabartma sahne kuyrukta üretilir, “Yaklaşık görselleştirme” etiketi taşır ve anatomik referans sayılmaz | Açık konu: tek görselden gerçek derinlik çıkmaz |
| 2026-12-26 | 13 | Girdi PII kapısından geçer; yüz, belirsiz OCR veya kişisel veri fail-closed reddedilir. Düşük güvende sonuç sunulmaz | Güvenlik, görsel kaliteden önce gelir |
| 2026-12-26 | 13 | Günlük kota 3, iş başı tahmini 0,02 USD, iş başı tavan 0,05 USD. Kota dolunca iş kuyruğa alınmaz. Üretim yerelde mock’tur | Maliyet kuralı; ücretli özellik sınırlı başlar |
| 2026-12-26 | 13 | Gerçek cihaz ve EAS bu makinede doğrulanmaz | Faz 13 mobil adımı |
| 2026-12-26 | 14 | İlk sürüm akışında yalnızca görsel paylaşılır; video depolama, yayın ve moderasyon maliyeti nedeniyle alınmaz | Açık konu ve maliyet kuralı |
| 2026-12-26 | 14 | Metin, görsel, yorum, hikâye, ilan, mesaj ve düzenleme PII kapısından geçer; belirsiz OCR veya yüz fail-closed yayını keser | Filtrelenmemiş içerik hiçbir yoldan yayınlanamaz |
| 2026-12-26 | 14 | Akademik onay rozeti istemci beyanından gelmez; yalnızca 2FA’lı yönetici elle verir | Sahte doğrulama olmasın |
| 2026-12-26 | 14 | Şikâyet kategorileri Spam/Dolandırıcılık, PII, yanıltıcı sağlık bilgisi, taciz ve yasaklı üründür. Aynı kişi aynı içeriği bir kez şikâyet eder. PII şikâyeti veya 3 şikâyet içeriği incelemeye kadar gizler | Moderasyon kuyruğu |
| 2026-12-26 | 14 | Engelleme ve sessize alma gönderi, ilan, yorum ve mesajı gizler. Mesajlaşma ürünü açık konudur; Faz 14 yalnızca engel denetimli asgari mesaj yolunu ekler | Engellenen kullanıcı mesajla ulaşamasın |
| 2026-12-26 | 14 | Docker yokken akış bellek deposundadır. Gerçek cihaz ve EAS bu makinede doğrulanmaz | Yerel ortam ve Faz 14 mobil adımı |
| 2026-12-26 | 15 | İkinci el ilanda durum yalnızca Sıfır / Hiç Kullanılmamış, Yeni Gibi, Az Kullanılmış, Yıpranmış / İşaretlenmiş etiketlerinden seçilir. Serbest metin reddedilir. Eksik parça veya çizik ayrı nottur ve PII kapısından geçer | Standart durum; alıcı yanıltılmasın |
| 2026-12-26 | 15 | İlan oluşturma ve alıcı-satıcı mesajında kart/IBAN paylaşmama, ön ödeme uyarısı ve kamuya açık teslim yeri listesi gösterilir; onay olmadan işlem yapılmaz | Teslimat güvenliği |
| 2026-12-26 | 15 | Şikâyet ve engelleme ayrı ekranlardadır. Profil şikâyeti PII veya eşik dolunca o hesabın gönderi, yorum ve ilanlarını gizler. Uyarı sayısı kayda geçer | Faz 15 şikâyet ve moderasyon |
| 2026-12-26 | 15 | Docker yokken akış bellek deposundadır. Gerçek cihaz ve EAS bu makinede doğrulanmaz | Yerel ortam ve Faz 15 mobil adımı |
| 2026-12-26 | 16 | Vaka grafiği sürümlüdür; oturum başladığı sürümde kalır. Çıkmaz düğüm ve döngü yayın öncesi reddedilir | Eski çözüm yeni grafa kaymasın |
| 2026-12-26 | 16 | Vakalar kurgusaldır. Taslak `vaka_raporu` kaydından üretilir, kimlik ayrıntısı taşınmaz, uzman onayı olmadan açılmaz | Uydurma vaka ve kimlik sızıntısı yasağı |
| 2026-12-26 | 16 | Tartışma yorumu etiket ister: Temel Bilim/Anatomi, Süreç ve Takip, Alternatif Yaklaşım, Kaynak/Literatür | Etiketli bakış açıları |
| 2026-12-26 | 16 | Docker yokken vaka motoru bellek deposundadır. Gerçek cihaz ve EAS bu makinede doğrulanmaz | Yerel ortam ve Faz 16 mobil adımı |
| 2026-12-26 | 17 | Rehber kartında kurum, sürüm ve tarih durur; süresi geçen kayıt uyarı taşır, gizlenmez | Çalışan güncel olmayan protokolü fark etsin |
| 2026-12-26 | 17 | Devir notu ve meslektaş paylaşımı hasta adı, protokol, TCKN veya telefon görünce fail-closed reddedilir; gerekçede yalnızca kategori döner | Hasta kimliği girilemez |
| 2026-12-26 | 17 | Telaffuz cihaz sesi izni ister. İzin yoksa veya dil desteklenmiyorsa yazılı telaffuz gösterilir; ücretli TTS yoktur | Maliyet kuralı ve güvenli geri dönüş |
| 2026-12-26 | 17 | Sık işler ana sayfa kısayoluyla bir, çekmeceyle iki dokunuşta açılır. Docker yokken bellek deposu kullanılır. Gerçek cihaz ve EAS bu makinede doğrulanmaz | Bitti ölçütü ve yerel ortam |
| 2026-12-26 | 18 | FINSIGHT sözleşmesi yokken mock adapter kullanılır; canlı tarama ağı kapalıdır | Açık konu: API ve veri sahibi tanımsız |
| 2026-12-26 | 18 | Kaynağı doğrulanmayan veya https bağlantısı olmayan haber/fırsat yayınlanmaz. Sponsorlu içerik etiketsiz çıkamaz | Fail-closed kaynak ve bitti ölçütü |
| 2026-12-26 | 18 | Haberler tek ekranda yurt içi/yurt dışı, kaynak ve branş filtresi taşır. Fırsatlarım ayrı menüdür; Burs/Staj/Konferans yalnızca kart etiketidir | Faz 18 menü kuralı; koyu fırsat görselindeki süzgeç çubuğu uygulanmaz |
| 2026-12-26 | 18 | Bildirim ve takvim izni uygulama içinde sorulur. `expo-notifications` ve `expo-calendar` teknoloji listesinde olmadığı için native izin paketi eklenmez. İzin reddedilince listeler açık kalır | Sürüm kuralı ve izin reddi |
| 2026-12-26 | 18 | Docker yokken radar bellek deposundadır. Gerçek cihaz ve EAS bu makinede doğrulanmaz | Yerel ortam ve Faz 18 mobil adımı |
| 2026-12-27 | 19 | Pazar yeri kitap ve ekipman ilanı, durum etiketi, güvenlik listesi ve alıcı-satıcı mesajı ister. Yasaklı ürün yazım oyunuyla da yayınlanamaz; şüpheli ilan insan incelemesinde kalır | Bitti ölçütü ve fail-closed yayın |
| 2026-12-27 | 19 | İndirim yalnızca whitelist mağaza ve sıfır ürün içindir. Alan adı taklidi, http ve iç içe yönlendirme reddedilir; dış bağlantı uyarı ister | Mağaza sahteciliği |
| 2026-12-27 | 19 | Pazar yerinde konum kullanılmaz. 18 yaş onayı sunucuda saklanır; onay yoksa ilan ve mesaj yoktur. Dolandırıcılık şikâyeti ilanı incelemeye kadar gizler | Yaş ve dolandırıcılık uç durumu |
| 2026-12-27 | 19 | Faz metnindeki “Faz 10 çalışan araçları” çalışan araçları ekranına bağlanır; panoya geçiş oradadır. Günlük çalışma özeti kartı pazar yerinde de durur | Faz 19 bağlantı ve ek madde |
| 2026-12-27 | 19 | Docker yokken pazar bellek deposundadır. Şema `0015_market` ile durur. Gerçek cihaz ve EAS bu makinede doğrulanmaz | Yerel ortam ve Faz 19 mobil adımı |
| 2026-12-27 | 19 | Pazar yeri ilanında fiyat veya ücretsiz/bağış zorunludur. Uygulama içi ödeme yoktur; kart/IBAN uyarısı durur | Faz 19 ek: fiyat |
| 2026-12-27 | 19 | Pazar yeri fotoğrafı `MARKETPLACE_PHOTOS_ENABLED` bayrağıyla yönetilir; varsayılan kapalıdır. Gerçek tarama servisi ve avukat görüşü canlıya çıkmadan önce yapılacak | Faz 19 ek: fotoğraf ve izin |
| 2026-12-27 | 20 | Free ve Pro bayrağı sunucudadır; istemci `isPro` iddiası 403 alır. Kota, fiyat, komisyon ve pay yapılandırmadan okunur | İstemci Pro bilgisine güvenilmez; kota değişince yeni sürüm gerekmez |
| 2026-12-27 | 20 | Uygulama içi satın alma yerelde mock belgedir. İptal dönem sonunda, iade hemen Pro kapatır; kullanıcı verisi silinmez | teknoloji.md mock kuralı ve mağaza kuralları |
| 2026-12-27 | 20 | Önerilen fiyat: aylık maliyet / aktif kullanıcı × (1 + mağaza komisyonu + pay). Pro kotaları açık konudur; sayılar yapılandırmadan gelir | Maliyet kuralı |
| 2026-12-27 | 20 | Docker yokken abonelik bellek deposundadır. Şema `0017_billing` ile durur. Gerçek cihaz ve EAS bu makinede doğrulanmaz | Yerel ortam ve Faz 20 mobil adımı |
| 2026-12-27 | 21 | Aydınlatma, açık rıza ve kullanım koşulları uygulamada gösterilir; hukukçu onayı gelmeden yayın metni sayılmaz | Faz 21 yasal madde; onay bu makinede alınamaz |
| 2026-12-27 | 21 | İstemci `x-medsight-client` sürümünü gönderir; `1.0.0` altı 426 alır. Sağlık kontrolü eski istemcide de açık kalır | Eski istemci uç durumu |
| 2026-12-27 | 21 | Kasa yedeği şifreli blob olarak alınır ve aynı cihaz anahtarıyla geri yüklenir. Anahtar yedeğe yazılmaz | Yedekten geri dönüş tatbikatı |
| 2026-12-27 | 21 | Makaleler ekranı onaylı genel havuz kayıtlarını listeler. Görseller yerleşim içindir; bölüm seçimi iki kademeli karar durur | Açık tema karşılaştırması ve Faz 02 kararı |
| 2026-12-27 | 21 | Zaman aşımında vaka yorumu, ilan metni ve mesaj şifreli taslakta kalır. Eski `schema_version: 1` kayıtlara varsayılan başlık doldurulur | Faz 21 taslak ve göç maddeleri |
| 2026-12-27 | 21 | Koyu temada zemin lacivert kalır. Dolgu düğmeleri ve seçili çipler yeşil, yazı açık; bağlantı ve çerçeve için açık teal ayrı durur. Sponsor ve klinik etiketler amber, kırmızı ve mavi ton kullanır | Koyu tema görselleri ve WCAG AA kontrast |
| 2026-12-27 | 21 | Dil seçimi Ayarlar ve giriş/kayıt küresindedir. İlk açılış cihaz dilini kullanır; TR/EN dışı İngilizceye düşer. Yalnızca TR ve EN tam çalışır, planlanan diller Yakında kalır. Hukuki metin makine çevirisiyle yayınlanmaz | Faz 21 Ek 5 |
| 2026-12-27 | 21 | Haber ve fırsat bildirimleri ayrı kanaldır. Tür yüklemede açık yazılır; sessiz saat ve günlük sınır iki kanalda da geçerlidir. Push bu fazda sahte kalır | Faz 21 Ek 4 |
| 2026-12-27 | 21 | Tarayıcı CORS izinli yöntemlerine PUT eklenir. Mobil istemci GET, POST, PUT, PATCH ve DELETE kullanır; özel başlıklar `content-type`, `authorization`, `x-medsight-client` ve `x-device-id` olarak kalır | Web’de bildirim tercihleri PUT ile kaydolsun |
| 2026-12-27 | 21 | Burs verenler Fırsatlarım içinde örnek kurum kartlarıdır. Yalnızca doğrulanmış https kayıt yayınlanır; başvuru, öğrenci verisi, bağış ve ödeme yoktur | Faz 21 Ek 1; uygulama yalnızca bilgilendirir |
| 2026-12-27 | 21 | Fırsat taraması yerelde mock arama adapter’ı kullanır; canlı Brave bağlanmaz. Aday havuzu, doğrulama ve 2FA’lı yönetici onayı olmadan yayın yoktur. Tavan aşılınca tarama durur | Faz 21 Ek 2 Parça 1 |
| 2026-12-27 | 21 | Tarama aday havuzu ve yayın kayıtları Postgres’te durur; testlerde bellek deposu yedek kalır. API ve işçi aynı tabloları okur | Faz 21 Ek 2 kalıcılık |
| 2026-12-28 | 22 | Özel mesajlaşma yalnızca 18 yaşını onaylamış hesaplara açıktır. Yaş onayı yoksa Mesajlar ekranı ve mektup simgesi yerine bilgilendirme gösterilir; sunucu da 403 döner | Kullanıcı kararı; reşit olmayanlar için DM kapalı |
| 2026-12-28 | 22 | Gerçek zamanlı iletim düzenli yoklama ile yapılır. WebSocket paketi teknoloji listesinde yoktur | Sürüm kuralı; yeni paket eklenmez |
| 2026-12-28 | 22 | Mesaj metni sunucuda AES-256-GCM ile şifreli saklanır. Log ve denetim kaydına metin yazılmaz. Saklama 24 aydır; hesap anonimleşince o kullanıcının sohbetleri silinir | Gizlilik ve KVKK saklama kuralı |
| 2026-12-28 | 22 | `MESSAGES_MEDIA_ENABLED` varsayılan kapalıdır. Kapalıyken yalnızca metin çalışır. Pazar yeri mesajları ayrı kalır | Faz 22 A kapsamı; medya B sohbetine bırakıldı |
| 2026-12-28 | 22 | Sohbet, şifreli mesaj, istek, engel, kısıtlama, sessize alma ve okundu kayıtları Postgres’te durur. Testlerde bellek deposu yedek kalır | Mesajların süreç belleğinde kaybolmaması |
| 2026-12-28 | 22 | Engelleyen kişinin listesinden sohbet gizlenir ve Engellediklerim’de durur. Engel kalkınca sohbet eski mesajlarıyla döner. Engellenen kişiye engel bilgisi verilmez; gönderim genel bir hata ile durur | Engel sonrası liste ve yazma davranışı |
| 2026-12-28 | 22 | Medya `MESSAGES_MEDIA_ENABLED` ile açılır; varsayılan kapalıdır. JPEG/PNG/WebP/PDF, 8 MB, günlük sınır, karantina, EXIF silme ve fail-closed tarama uygulanır. Zararlı yazılım ve uygunsuz görsel taraması mock’tur | Faz 22 B medya hattı; gerçek sağlayıcı açık konuda |
| 2026-12-28 | 22 | Kaynak kartında lisans ve https bağlantı zorunludur; NC lisans geçmez. Yönetici yalnızca şikâyet edilen mesaj ve medyayı görür; erişim takma kimlikle denetime yazılır | Kart lisansı ve şikâyet incelemesi |
| 2026-12-28 | 22 | Kaydet yalnızca kullanıcı dokununca çalışır; ilk kayıtta hasta kimliği uyarısı vardır. `expo-media-library` teknoloji listesinde olmadığı için web indirme ve sistem paylaşımı kullanılır; iOS ekleme-only galeri izni paket eklenince uygulanır | Galeri kaydı ve sürüm kuralı |
| 2026-12-28 | 22 | Aydınlatma metninde mesajların sunucuda AES-256-GCM ile saklandığı ve uçtan uca şifreleme olmadığı yazılır | Gizlilik maddesi |
| 2026-12-28 | 23 | Sade sürüm seçildi: görünüm yakalanır, üstüne çizim ve yazı notu eklenir. Çizim modele bağlı değildir | Kullanıcı onayı; gelişmiş iğne sonraki iş |
| 2026-12-28 | 23 | Bitki hücresi modeli CC BY 4.0 ve NIH 3D kaynağıyla açılır. İç lisans kimliği `cc-by`dir. Ekranda atıf zorunludur: Plant Cell, Color Coded by Organelle, Julian Neagu (VisionVix), CC BY 4.0, NIH 3D 3DPX-024218. Boyut için küçültülmüştür. Lisans veya kaynak yoksa model açılmaz | Ücretli uygulama; fail-closed lisans ve atıf |
| 2026-12-28 | 23 | 3D çevrimdışı taslak ve eşitleme `MODEL_SKETCH_OFFLINE_ENABLED` ile kapalıdır; varsayılan `false`. Kapalıyken 3D ekranda taslak veya eşitleme metni görünmez | Çevrimdışı 3D bu fazda yok; sonraki iş |
| 2026-12-28 | 23 | Telefon teşhisi: sarı bant sağlık, kasa, senkron ve 401 için ayrılır. Native kasa Web Crypto yoksa SDK 58 `expo-crypto` AES-GCM kullanır; kayıt biçimi `v1.iv.cipher` kalır | Kullanıcı onaylı telefon düzeltmesi; Faz 23 çizim kapsamı dışında |
| 2026-12-28 | 23 | 3D Not al, GL anlık görüntüsünü `expo-file-system/legacy` ile base64 okur ve geçici dosyayı siler. `takeSnapshotAsync` SDK 58’de base64 döndürmez | Android Expo Go `File.bytes` READ iznini reddediyor |
