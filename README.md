# Liinks – Hostinger üçün layihə

Liinks ana səhifəni, hesab girişini, canlı səhifə redaktorunu və yayımlanan profilləri təqdim edən Node.js və SQLite tətbiqidir. Yeni profillər qaralama kimi başlayır. Google, Instagram və AI inteqrasiyaları server konfiqurasiyasından asılıdır.

## GitHub-dan Hostinger-ə deploy

1. ZIP-i açın. Daxilindəki fayl və qovluqları GitHub repozitoriyasının kökünə yükləyin. Kökdə `package.json`, `package-lock.json`, `server.js` və `public/` birlikdə görünməlidir.
2. Hostinger hPanel-də Node.js web tətbiqi yaradın. GitHub bağlantısını seçin, repozitoriyanı və kodu yüklədiyiniz branch-i göstərin.
3. Aşağıdakı parametrlərlə deploy edin.

| Sahə | Dəyər |
|---|---|
| Framework preset | Other |
| Branch | main (və ya istifadə etdiyiniz branch) |
| Root directory | Repozitoriyanın kökü |
| Node.js | 22.x |
| Package manager | npm |
| Build command | None |
| Output directory | Boş saxlayın |
| Entry file | server.js |
| Start command (soruşularsa) | npm start |

Server hPanel-in verdiyi PORT dəyərini oxuyur. Lokal işəsalmada standart port 3000-dir. Deploy bitdikdə domeni açın. Domenin sonuna `/api/health` əlavə etdikdə `{"status":"ok"}` cavabı görünməlidir.

## Lokal işəsalma

Node.js 22 quraşdırılmış kompüterdə repozitoriyanın kökündə işlədin.

```bash
npm ci
npm start
```

Brauzerdə http://localhost:3000 açın. Server statik faylları başlanğıcda yükləyir. Lokal dəyişiklikdən sonra prosesi yenidən başladın.

## Struktur

| Yol | Təyinat |
|---|---|
| public/index.html | Ana səhifə və bölmələr |
| public/landing.css, public/auth.css | Ana səhifə və giriş formalarının görünüşü |
| public/dashboard.js, public/profile-renderer.js | Redaktor və yayımlanan profil |
| public/app.js | İnteraktiv davranışlar |
| public/profiles.js | Nümunə profillərin siyahısı |
| public/assets/ | Şəkillər və şriftlər |
| server.js | HTTP serveri və sağlamlıq yoxlaması |
| docs/design/ | Layihə üçün təqdim edilmiş dizayn faylları |

[Hostinger-in rəsmi Node.js deploy təlimatı](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/)

## Instagram paylaşımları

Instagram blokunun avtomatik rejimi Meta Business Discovery vasitəsilə açıq peşəkar profillərin son üç paylaşımını göstərir. Hostinq mühitində INSTAGRAM_GRAPH_TOKEN (Meta Facebook User tokeni), INSTAGRAM_GRAPH_USER_ID (girişi olan peşəkar hesabın ID-si) və INSTAGRAM_GRAPH_VERSION (tətbiqinizin Graph API versiyası) təyin edilir. Token serverdə saxlanılır. Hər Instagram hesabı üzrə nəticə beş dəqiqəyə qədər keşdə qalır. Qalereyaya fayldan yüklənən şəkillər DATA_DIR qovluğunun images alt qovluğunda saxlanılır. Əl rejimində üçədək post və ya Reels keçidi, istəyə bağlı üz qabığı ilə əlavə edilə bilər.

[Meta Business Discovery tələbləri](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/business_discovery)

## AI ilə şəkil yaratma

Şəkil redaktorundakı AI funksiyasını aktivləşdirmək üçün hostinqdə OPENAI_API_KEY və OPENAI_IMAGE_ALLOWED_HANDLES (vergüllə ayrılmış istifadəçi adları) təyin edilir. OPENAI_IMAGE_MODEL istəyə bağlıdır. Server hər sorğuda bir şəkil yaradır və qalereya faylları ilə eyni qovluqda saxlayır.

[OpenAI Images API](https://developers.openai.com/api/reference/resources/images/methods/generate)

## Google ilə giriş

Hostinqdə GOOGLE_CLIENT_ID və GOOGLE_CLIENT_SECRET təyin edilir. Google Cloud-da icazəli geri dönüş ünvanları domeninizdəki /login və /signup ünvanları olmalıdır. Alternativ olaraq GOOGLE_REDIRECT_URI ilə bir vahid geri dönüş ünvanı təyin edin. Həmin ünvanın yolu /i/auth/google/callback ola bilər. Konfiqurasiya olmadıqda e-poçt və şifrə ilə giriş mövcuddur.

[Google OAuth geri dönüş qaydaları](https://developers.google.com/identity/protocols/oauth2/web-server)
