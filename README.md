# MEDSIGHT

Sağlık bilimleri öğrencileri, sağlık çalışanları ve meraklılar için telefon, tablet ve web uygulaması. MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.

## Gereksinimler

- Node.js 24 LTS
- pnpm 12
- Docker Desktop (PostgreSQL 18 + pgvector, Redis)

CI Linux üzerinde pnpm 12 kullanır. Tam sürümler `pnpm-lock.yaml` ile kilitlenir.

## Temiz klondan açılış

```bash
git clone <depo-url>
cd MEDSIGHT_PROJE
cp .env.example .env
```

`.env` içine yerel değerleri yazın. Docker Compose varsayılanları:

```
NODE_ENV=development
APP_ENV=development
DATABASE_URL=postgresql://medsight:medsight@localhost:5432/medsight
REDIS_URL=redis://localhost:6379
API_HOST=0.0.0.0
API_PORT=3001
LLM_API_KEY_DEV=dev-local-key
LLM_API_KEY_PROD=prod-local-key
DEV_MONTHLY_SPEND_CAP_USD=5
PROD_MONTHLY_SPEND_CAP_USD=50
PAID_FEATURES_ENABLED=false
AUTH_SECRET=local-auth-secret
IDENTITY_STORE=postgres
ADMIN_EMAIL=
SMS_PROVIDER=mock
OCR_PROVIDER=mock
FACE_PROVIDER=mock
LLM_PROVIDER=mock
DOI_PROVIDER=mock
OAI_PROVIDER=mock
SIGI_DAILY_LIMIT=20
SIGI_ADMIN_POOL_UPLOAD=true
```

Geliştirme ve üretim anahtarları ayrıdır. Geliştirme tavanı üretim tavanından düşüktür. Ücretli özellikler varsayılan olarak kapalıdır.

```bash
pnpm install
docker compose up -d
pnpm --filter @medsight/api prisma:generate
pnpm dev:api
```

Ayrı bir terminalde:

```bash
pnpm dev:worker
pnpm dev:mobile
```

- API sağlık ucu: [http://localhost:3001/health](http://localhost:3001/health)
- Web: Expo çıktısındaki `w` tuşu
- Android: Expo Go veya `pnpm --filter @medsight/mobile android`
- iOS: Expo Go veya macOS üzerinde `pnpm --filter @medsight/mobile ios`

Geliştirme derlemesi için EAS profilleri `apps/mobile/eas.json` içindedir (`development`, `preview`, `production`).

```bash
cd apps/mobile
npx eas-cli build --profile development --platform android
npx eas-cli build --profile preview --platform android
```

## Test ve denetim

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm secret-scan
```

Eksik ortam değişkeninde API ve worker açık hata ile kapanır. Veritabanı veya Redis kapalıyken `/health` 503 döner.

## Depo yapısı

```
apps/mobile      Expo uygulaması (web dahil)
apps/api         Fastify API
apps/worker      zamanlanmış işler
packages/shared  Zod şemaları, tipler, i18n, tasarım token'ları
docs/  phases/  design/referanslar/
```

## Fazlar

Yalnızca açık fazın kapsamı yapılır. Faz 00 iskelet ve CI'dır. Faz 01 tasarım sistemi ve adaptif kabuktur. Faz 04 not kasası cihazda şifrelenir. Faz 05 Sigi çekirdeği mock LLM ve izinli yerel katalogla çalışır. Sonraki faza geçmeden önce onay gerekir.

Özel mesajlaşma yalnızca 18+ hesaplara açıktır. Metin sunucuda AES-256-GCM ile saklanır; uçtan uca şifreleme yoktur. `MESSAGES_MEDIA_ENABLED` varsayılan kapalıdır. Açıkken fotoğraf ve PDF karantina, tür kontrolü, EXIF silme ve mock taramadan geçer; belirsiz medya karşı tarafa gitmez. Yönetici yalnızca şikâyet edilen içeriği, 2FA ile görür.
