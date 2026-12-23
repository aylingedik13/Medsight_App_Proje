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
