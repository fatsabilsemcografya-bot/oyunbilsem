# OynayaBİLSEM

Harun Mutlu’nun bağımsız eğitim çalışmasıdır. Kurum adına resmî hizmet sunmaz. Ana sayfa ve bilgi merkezi GitHub Pages üzerinden, atölye API’si Supabase üzerinden çalışır.

## Öğrenci ve eser gizliliği

Öğrenci hesabı, öğrenciye e-posta daveti ve doğrudan öğrenci yüklemesi kapalıdır. dene.html sunucuya dosya göndermeden yerel önizleme yapar. Yalnızca güvenilir, kişisel veriden arındırılmış oyunları çalıştırın. Ziyaretler teknik bağlantı verisi oluşturabilir.

Yetişkin yetkili, oyun dosyasını ve kapağı yerelde inceler. Dosya içindeki isimler, üst veriler, lisans bilgileri, kişiyi tanımlayan kodlar, sesler, resimler, parolalar, dış bağlantılar ve kişisel veriler kontrol edilmelidir. Anonimleştirme mümkün değilse yüklemeyin. İzin süresinin son günü Türkiye saatine göre hesaplanır. Geçerlilik süresi dolan içerik sorguda görünmez, saatlik iş yayını düzeltmeye döndürür. Dosya otomatik olarak silinmez. Hesapların ve dosyaların saklama, imha ve yedek prosedürlerini ayrıca belirleyin.

## Davet

1. Veri aktarımı şartlarını, sağlayıcı sözleşmelerini ve aydınlatmayı hukuk danışmanınızla değerlendirin. Davet sadece önceden bilgilendirilen yetişkinlere gönderilir.
2. Resend Domains ekranında oynayabilsem.com için belirtilen DKIM ve SPF kayıtlarını doğrulayın. Google posta kayıtlarını koruyun. Açılma ve tıklama takibini kapalı tutun.
3. Yalnızca gönderim yetkili anahtarı Supabase Edge Functions Secrets içinde RESEND_API_KEY olarak saklayın. Gönderim adresi uyelik@oynayabilsem.com olarak sabittir. Anahtarları GitHub’a koymayın.
4. Yönetici panelinde Kullanıcılar bölümünden yetişkin daveti oluşturun. Teslimi Resend üzerinden kontrol edin. Bekleyen davet iptal edilebilir. Bağlantı 24 saat içinde tek sefer kullanılır. Davet açılınca otomatik tüketilmez. Doğrulama ve parola gönderimi sonrasında hesap oluşur.
5. Açık kayıt gerekmiyor. Supabase Auth ayarlarında dışarıdan kayıtları kapatın ve hesap açmayı yalnızca sunucu tarafında bırakın. Doğrudan Auth kullanıcısı olmak site üyeliği vermez.

## Bakım

Temel şema ve permissions.sql üretimde uygulanmıştır. backend/index.ts atolye Edge Function kaynağıdır. Genel katalog, yayın oynatma ve davet kullanımı dışındaki işlemler için oturum ve etkin rol kontrol edilir. GitHub Pages sunucu kodunu kendiliğinden güncellemez. Davetler Resend’de yayımlanan oynayabilsem-atolye-daveti şablonunu ROLE ve INVITE_URL değişkenleri ile kullanır. İçerik değiştiğinde posta-onizleme.html dosyasını da güncelleyin.
