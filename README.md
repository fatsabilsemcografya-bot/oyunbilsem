# OynayaBİLSEM

[Fatsa BİLSEM öğrenci oyunları sergisi](https://oynayabilsem.com) GitHub Pages üzerinden sunulur. Yönetim paneli ana sayfadaki **Giriş yap** düğmesinden açılır.

## Yayın akışı

- **Öğrenci** kendi oyunlarını gönderir, inceleme durumuna bakar ve düzeltme notuna göre yeni bir sürüm yükler.
- **Öğretmen** çalışmaların önizlemesini açar, düzeltme ister, yayınlar veya yayından kaldırır. Kendi oyununu inceleyemez.
- **Site yöneticisi** tüm oyunları inceler, hesap oluşturur, başkalarının rolünü ve erişimini değiştirir. Site düzeni ekranında başlık, açıklama, duyuru, görsel ve örnek oyun tercihini düzenler.

Kullanıcıya ait e-posta ve parola herkese açık dosyalara yazılmamalıdır. İlk yönetici için doğrulanmış e-posta rezervasyonu Supabase projesinde saklanır. Diğer hesapları yönetici Kullanıcılar ekranından oluşturur. İlk parolalar güvenli bir kanalla iletilmeli ve Hesabım bölümünden değiştirilmelidir. Ortak bilgisayarda oturumu kapatın.

## Oyun hazırlama

UTF-8 kodlu, çevrimdışı çalışan tek HTML dosyası (en fazla 2 MiB) ve bir JPG, PNG veya WebP kapak (en fazla 5 MiB) yükleyin. JS/CSS ve görselleri dosyaya gömün. Kapak 640 × 400 olarak hazırlanır. Oyunlar ayrı bir sandbox içinde çalışır. Haricî istekler, form gönderimi ve ana sayfaya erişim kısıtlanır. Gönderilen kodun ve görsellerin güvenliğini, yayın iznini ve kişisel bilgilerin bulunmadığını onaydan önce inceleyin. Gerçek ad yerine rumuz kullanın. Örnek oyunlar ilk yayınla birlikte gizlenir.

## Bakım

- ayar.js yalnızca proje URL'sini ve tarayıcıda kullanılabilen yayın anahtarını tutar.
- backend/schema.sql temel tabloları tanımlar. Üretimde uygulanmıştır. Verilere doğrudan istemci erişimi kapalıdır.
- backend/index.ts Supabase atolye fonksiyonudur. catalog ve play herkese açıktır. Diğer istekleri fonksiyon içinde Supabase Auth ve üyelik kontrolleri korur. GitHub Pages sunucu fonksiyonunu otomatik güncellemez.
- E-posta gönderimi yapılandırılmamıştır. Kullanıcılar bildirim ve geri bildirimlerini panelde görür.
