# Durum

Faz 09 toplu veri yükleme kuruldu: konu ağacı, 50 soruluk sınama seti, izin listesi, kuru çalıştırma ve onay, bütçe tavanı, lisans bekletme listesi, çok dilli kaynak ve çeviri etiketi. Canlı PMC/OAI ağı mock’tur.

Faz 08 kullanıcı katkısı kuruldu: rıza ekranı, kişisel kopyanın yerinde kalması, karantina kopyası, ayıklama hattı, bilgi kartları, geri çekme ve `/havuza-oner` / `/havuz-isle` komutları. Asistan hiçbir kaydı `onayli` yapamaz.

Faz 07 ortak bilgi havuzu kuruldu: yönetici PDF/bağlantı yüklemesi teyitten geçerse onaylı genel parçalara ayrılır, standart kullanıcı adayı incelemede kalır, kişisel dosya yalnızca sahibine döner, PII ve NC lisans reddedilir, toplu OAI-PMH/bağlantı işi hata yalıtımlıdır, maliyet panosu web yöneticisindedir.

Faz 02 branş seçimi düzeltildi: kategori sonra branş, katalog `packages/shared/data/branches.json` dosyasından gelir, arama ve “Listede yok, ekle” vardır, öneri yönetici onayından sonra listeye girer, kayıtlar branş kimliğiyle bağlanır.

Faz 06 bilgi havuzu ve kalite güvencesi kuruldu: sohbet ve paylaşım adayları `inceleme_bekliyor` girer, yönetici web panelinde onaylar, çelişki/çift kayıt/kırık bağlantı işaretlenir, referans yenileme denetim kaydına yazılır. Mobilde kullanıcı yalnızca kendi öneri durumunu görür.

Faz 05 Sigi çekirdeği, Faz 04 çevrimdışı dayanıklılık ve not kasası, Faz 03 güvenlik kapısı, Faz 02 kimlik, Faz 01 kabuk ve Faz 00 iskeleti duruyor.

Yerelde doğrulananlar: paylaşılan paket katkı ayıklama testleri, API katkı testleri (rıza, PII kategorisi, gizli talimat, geri çekme, tekrar sınırı, telif, sohbet komutları), worker, çekirdek ve mobil rıza ekranı; tip denetimi; lint; gizli anahtar taraması. Docker yokken kimlik, gizlilik, notlar, Sigi ve katkı karantinası bellek deposundadır.

Henüz bu makinede doğrulanamayanlar: gerçek iOS/Android cihaz, EAS preview, GitHub CI, canlı LLM, gerçek DOI/OAI çözümlemesi ve Expo web paketinin OneDrive `readlink` hatası yüzünden tarayıcıda açılması. `http://localhost:8081` boş sayfa döndü; JS paketi 500 verdi. OneDrive kilitleri `pnpm install` sırasında bazı paketleri node_modules’a yazamadı; eksik paketler elle yerleştirildi.

`packages/core` içindeki Faz 00-13 kural taslakları duruyor. Bunlar gerçek kullanıcı verisi için yeterli değildir.
