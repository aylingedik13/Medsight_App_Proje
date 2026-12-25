# Durum

Faz 02 kimlik, branş ve hesap yaşam döngüsü kuruldu: e-posta + parola, telefon + SMS OTP (mock), benzersiz ASCII kullanıcı adı, rol ve branş beyanı, TOTP + kurtarma kodları, oturum listesi, yenileme, tüm cihazlardan çıkış, dondurma, 30 gün beklemeli silme. Profil ekranı `design/Profil.png` ve koyu tema görseline göredir; takipçi sayıları sonraki faz yer tutucusudur.

Faz 01 kabuğu duruyor: tema token’ları, tr/en sözlük, ilk açılış, çekmece, alt gezinme, yan panel, içerik çipleri ve boş/yükleniyor/hata/çevrimdışı durumları.

Faz 00 iskeleti duruyor: pnpm monorepo, Expo uygulaması, Fastify API, worker, Docker Compose, `/health`, ortam şeması, `schema_version`, maliyet anahtar ayrımı ve CI iş akışı.

Yerelde doğrulananlar: paylaşılan paket, API kimlik testleri, worker, çekirdek ve mobil testler; tip denetimi; lint; gizli anahtar taraması. Tarayıcıda kayıt, giriş, çıkış, profil (açık ve koyu tema, 320 px), ayarlar, 2FA kurulum anahtarı ve silme onayı görüldü. Açık ve koyu tema tarayıcıda görüldü. Docker Desktop yokken kimlik bellek deposundadır; `/health` veritabanı kapalıyken 503 döner.

Henüz bu makinede doğrulanamayanlar: gerçek iOS/Android cihaz, %200 yazı boyutu, EAS preview, GitHub CI, Postgres kimlik deposu. `pnpm.exe` Device Guard tarafından engelleniyor.

`packages/core` içindeki Faz 00-13 kural taslakları duruyor. Bunlar gerçek kullanıcı verisi için yeterli değildir.
