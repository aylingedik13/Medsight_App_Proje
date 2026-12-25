# Faz 00: Proje iskeleti ve CI

Önce oku: `docs/teknoloji.md`, `.cursor/rules/`, `docs/kararlar.md`, `docs/acik-konular.md`
Bağımlılık: yok

## Yapılacaklar
- [x] pnpm monorepo ve depo yapısı; Expo uygulaması, Fastify API, worker
- [x] Docker Compose: PostgreSQL 18 + pgvector, Redis
- [x] Ortam değişkeni şeması (Zod), `.env.example`, `/health` ucu
- [x] Lint, tip denetimi, test, gizli anahtar taraması yapan GitHub Actions
- [x] Tüm kayıtlarda (vaka, not, özet, referans) zorunlu `schema_version` alanı; sürüm yoksa kayıt reddedilir
- [x] Maliyet: geliştirme ortamı API anahtarlarında düşük harcama tavanı; üretim anahtarlarından ayrı

## Mobil adımlar
- [ ] Expo geliştirme derlemesi (dev build) gerçek telefonda açılır; EAS profilleri hazır.
- [ ] iOS ve Android gerçek cihazda, küçük ve büyük ekranda denendi
- [x] Aydınlık/karanlık tema ve %200 yazı boyutu
- [ ] EAS preview derlemesi açıldı

## Uç durum testleri
- [x] Eksik ortam değişkeninde açık hata ile kapanır
- [x] Veritabanı kapalıyken `/health` 503 döner
- [x] Sürümsüz veya bilinmeyen sürümlü kayıt reddedilir
- [x] Geliştirme anahtarı üretim bütçesini harcayamaz

## Bitti ölçütü
Temiz klondan README adımlarıyla iOS/Android, web ve API açılır; CI yeşildir.

## Kapanış
- [ ] Testler yerelde ve CI’da geçti
- [x] `docs/kararlar.md` güncellendi
- [ ] Commit, `faz-00` etiketi, GitHub push
