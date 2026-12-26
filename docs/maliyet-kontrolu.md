# Maliyet kontrolü

Amaç: sürpriz fatura olmaması.

## Kalemler
Yapay zekâ modeli (çoğu zaman en büyük), web araması, embedding (toplu yükleme), depolama ve sunucu, OCR, SMS (OTP), mağaza komisyonu.

## Örnek hesap (yalnızca fikir vermek için)
Web araması sorgu başına yaklaşık 0,005 dolar (Brave Search API: 1.000 istek 5 dolar): 5.000 sorgu ayda yaklaşık 25 dolar, 50.000 sorgu yaklaşık 250 dolar. Canlı anahtar açılmadan önce Brave panelinde harcama tavanı ve uyarı ayarlanır.

## Korumalar
1. Ücretsiz kullanıcıda web araması kapalı veya günde 1-2 sorgu; havuz ve bilimsel arama serbest.
2. Pro'da aylık kota.
3. Kullanıcı başına ve küresel tavan; %50, %80, %100 uyarı; %100'de ücretli özellikler otomatik kapanır.
4. Önbellek (kişisel dosyadan üretilenler hariç).
5. Toplu yüklemede kuru çalıştırma ve onay.
6. Sağlayıcı panellerinde ayrıca tavan.

## Önerilen başlangıç değerleri (onayına açık; değiştirebilirsin)
| Kalem | Aylık tavan | Kullanıcı başı günlük sınır |
|---|---|---|
| Yapay zekâ modeli | 50 dolar (başlangıç) | Ücretsiz: 20 mesaj; Pro: ayrıca belirlenir |
| Web araması | 25 dolar | Ücretsiz: 0-2; Pro: aylık kota |
| Toplu yükleme (tek seferlik) | 30 dolar, kuru çalıştırma onayından sonra | - |
| Diğer (OCR, SMS, depolama) | 25 dolar | - |

Bunlar tahmindir; ilk ay gerçek harcamaya göre güncellenir. %100'de ücretli özellikler otomatik kapanır.
