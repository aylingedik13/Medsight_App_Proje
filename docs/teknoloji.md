# Teknoloji ve sürümler (16 Aralık 2026'da npm'den kontrol edildi)

## İstemci (tek kod tabanı: iOS, Android, web)
| Paket | Sürüm |
|---|---|
| Expo SDK | ~58.1 |
| React Native | 0.88.2 (Expo'nun sabitlediği; npm'deki en yenisi değil) |
| React / React DOM | 19.3.0 |
| react-native-web | ~0.21.4 |
| Expo Router | ~58.1.0 |
| TypeScript | ~6.0.3 (Expo şablonuyla uyumlu; 7'ye geçmeyin) |
| TanStack Query | 5.108 |
| Zustand | 5.x |
| expo-image-picker / expo-image-manipulator | ~58.0.10 / ~58.0.16 (Expo SDK 58) |
| expo-document-picker | ~58.0.5 (Expo SDK 58) |
| expo-crypto / expo-screen-capture | ~58.0.9 / ~58.0.6 (Expo SDK 58) |
| @react-native-async-storage/async-storage | 2.2.0 (Expo SDK 58) |
| three / @react-three/fiber / expo-gl | 0.187 / 9.8.2 / ~58.0.4 (Faz 06'da cihazda doğrulanacak) |
| expo-file-system | ~58.0.18 (Expo SDK 58; legacy okuma, GL anlık görüntüsü) |
| LLM sağlayıcı | Yerelde `LLM_PROVIDER=mock`; canlı model sürümü sağlayıcı seçilince `docs/teknoloji.md`ye eklenir |
| DOI / DergiPark OAI-PMH | Yerelde `DOI_PROVIDER=mock`, `OAI_PROVIDER=mock`; canlı çözümleme sağlayıcı seçilene kadar yapılmaz |
| Web araması | Seçilen sağlayıcı Brave Search API; yerelde `SEARCH_PROVIDER=mock`, `WEB_SEARCH_ENABLED=false`. Google Custom Search JSON API yeni müşteriye kapalıdır ve 1 Ocak 2027’de kapanır |
| Uygulama içi satın alma | Yerelde `IAP_PROVIDER=mock`; canlı Apple/Google paketi teknoloji listesine eklenmeden açılmaz |

Expo paketleri `npx expo install` ile kurulur.

## Sunucu
| Parça | Sürüm |
|---|---|
| Node.js | 24 LTS (güncel güvenlik yaması) |
| Fastify | 5.12 |
| Prisma / @prisma/client | 7.10.1 (8 henüz RC, kullanmayın) |
| Zod | 4.6 |
| PostgreSQL + pgvector | 18 + 0.8.x; imaj `pgvector/pgvector:0.8.7-pg18` |
| BullMQ + Redis | 6.7 + 8.x; imaj `redis:8.12.2-alpine` |

## Araçlar
pnpm 12 (monorepo), Vitest 4.1 (sunucu), jest-expo ~58.0 ve React Native Testing Library 14 (istemci), GitHub Actions.

## Kurallar
- Tam sürümler `pnpm-lock.yaml` ile kilitlenir. Ana sürüm yükseltmesi ayrı bir iştir.
- LLM, OCR, SMS, e-posta ve depolama sağlayıcıları sunucuda arayüz (adapter) arkasında durur; yerelde sahte (mock) sürümle çalışır.

## Depo yapısı
    apps/mobile      Expo uygulaması (web dahil)
    apps/api         Fastify API
    apps/worker      zamanlanmış işler
    packages/shared  Zod şemaları, tipler, i18n, tasarım token'ları
    docs/  phases/  design/referanslar/
