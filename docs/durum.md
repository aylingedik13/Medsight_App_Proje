# Durum

Faz 03 güvenlik ve gizlilik altyapısı kuruldu: PII metin kuralları, mock OCR/yüz adapter’ı, append-only denetim kaydı, hız sınırı, kota ve maliyet sarmalayıcı, dosya karantinası, EXIF temizliği, içerik engeli, lisans/kaynak kontrolü ve tek yayın kapısı.

Faz 02 kimlik, branş ve hesap yaşam döngüsü duruyor: e-posta + parola, telefon + SMS OTP (mock), benzersiz ASCII kullanıcı adı, rol ve branş beyanı, TOTP + kurtarma kodları, oturum listesi, yenileme, tüm cihazlardan çıkış, dondurma, 30 gün beklemeli silme.

Faz 01 kabuğu duruyor: tema token’ları, tr/en sözlük, ilk açılış, çekmece, alt gezinme, yan panel, içerik çipleri ve boş/yükleniyor/hata/çevrimdışı durumları.

Faz 00 iskeleti duruyor: pnpm monorepo, Expo uygulaması, Fastify API, worker, Docker Compose, `/health`, ortam şeması, `schema_version`, maliyet anahtar ayrımı ve CI iş akışı.

Yerelde doğrulananlar bu kapanışta test komutlarıyla güncellenir. Docker Desktop yokken kimlik ve gizlilik bellek deposundadır; `/health` veritabanı kapalıyken 503 döner.

Henüz bu makinede doğrulanamayanlar: gerçek iOS/Android cihaz, EAS preview, Postgres denetim tetikleyicisinin canlı çalışması. `pnpm.exe` Device Guard tarafından engelleniyor.

`packages/core` içindeki Faz 00-13 kural taslakları duruyor. Bunlar gerçek kullanıcı verisi için yeterli değildir.
