# Durum

Faz 01 kabuğu kuruldu: tema token’ları, tr/en sözlük, ilk açılış, çekmece, alt gezinme, yan panel, içerik çipleri ve boş/yükleniyor/hata/çevrimdışı durumları. Menü, faz maddeleri ile `design/Menü.png` görsellerinin birleşimidir.

Faz 00 iskeleti duruyor: pnpm monorepo, Expo uygulaması, Fastify API, worker, Docker Compose, `/health`, ortam şeması, `schema_version`, maliyet anahtar ayrımı ve CI iş akışı.

Yerelde doğrulananlar: paylaşılan paket, API, worker, çekirdek ve mobil kabuk testleri; tip denetimi; lint; web’de aydınlık/karanlık tema, ilk açılış, çekmece, 320/390 genişlik ve geniş ekran yan paneli. Veritabanı kapalıyken `/health` 503 döndü.

`pnpm-lock.yaml` üretildi; `apps/api`, `apps/mobile`, `apps/worker` ve `packages/shared` kilitlendi.

Henüz bu makinede doğrulanamayanlar: Docker Desktop yok (PostgreSQL/Redis ayağa kalkmadı), gerçek iOS/Android cihaz testi yok, EAS derlemesi açılmadı, GitHub CI çalışmadı. `pnpm.exe` Device Guard tarafından engelleniyor.

`packages/core` içindeki Faz 00-13 kural taslakları duruyor. Bunlar gerçek kullanıcı verisi için yeterli değildir.
