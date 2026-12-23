# Durum

Faz 00 iskeleti kuruldu: pnpm monorepo, Expo uygulaması, Fastify API, worker, Docker Compose, `/health`, ortam şeması, `schema_version`, maliyet anahtar ayrımı ve CI iş akışı.

Yerelde doğrulananlar: paylaşılan paket, API, worker ve çekirdek testleri; tip denetimi.

Henüz bu makinede doğrulanamayanlar: Docker Desktop yok (PostgreSQL/Redis ayağa kalkmadı), gerçek iOS/Android cihaz testi yok, EAS derlemesi açılmadı, GitHub CI çalışmadı, `pnpm.exe` Device Guard tarafından engellendiği için `pnpm-lock.yaml` üretilemedi.

`packages/core` içindeki Faz 00-13 kural taslakları duruyor. Bunlar gerçek kullanıcı verisi için yeterli değildir.
