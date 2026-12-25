# Durum

Faz 02 kimlik, branş ve hesap yaşam döngüsü kuruldu: e-posta + parola, telefon + SMS OTP (mock), benzersiz ASCII kullanıcı adı, rol ve branş beyanı, TOTP + kurtarma kodları, oturum listesi, yenileme, tüm cihazlardan çıkış, dondurma, 30 gün beklemeli silme. Profil ekranı `design/Profil.png` ve koyu tema görseline göredir; takipçi sayıları sonraki faz yer tutucusudur.

Faz 01 kabuğu duruyor: tema token’ları, tr/en sözlük, ilk açılış, çekmece, alt gezinme, yan panel, içerik çipleri ve boş/yükleniyor/hata/çevrimdışı durumları.

Faz 00 iskeleti duruyor: pnpm monorepo, Expo uygulaması, Fastify API, worker, Docker Compose, `/health`, ortam şeması, `schema_version`, maliyet anahtar ayrımı ve CI iş akışı.

Yerelde doğrulananlar: paylaşılan paket, API kimlik testleri, worker, çekirdek ve mobil testler; tip denetimi; lint; gizli anahtar taraması. Tarayıcıda kayıt, giriş, çıkış, profil (açık ve koyu tema, 320 px, %200 yazı), ayarlar, 2FA kurulum anahtarı ve silme onayı görüldü. Docker Desktop yokken kimlik bellek deposundadır; `/health` veritabanı kapalıyken 503 döner.

GitHub CI son push’ta lint adımında düştü: `scripts/secret-scan.mjs` içindeki `/* global console, process */` satırı. Yerelde bu satır kaldırıldı ve `eslint.config.js` içinde `.mjs` dosyalarına Node globalleri verildi; lint yerelde geçiyor. Bu düzeltme henüz commit/push edilmediği için uzak CI yeşil değil.

Henüz bu makinede doğrulanamayanlar: gerçek iOS/Android cihaz, EAS preview (Expo oturumu yok), Postgres kimlik deposu. `pnpm.exe` Device Guard tarafından engelleniyor.

`packages/core` içindeki Faz 00-13 kural taslakları duruyor. Bunlar gerçek kullanıcı verisi için yeterli değildir.
