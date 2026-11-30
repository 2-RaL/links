# Liinks – Hostinger üçün layihə

Bu repozitoriya interaktiv ana səhifəni və onu təqdim edən Node.js serverini ehtiva edir. Profil kartları, tema redaktoru, qiymət keçidi və FAQ brauzerdə işləyir. Giriş, qeydiyyat və orijinal profillərə keçid Liinks saytına yönləndirir. MySQL və API açarı tələb olunmur.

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
| public/style.css | Dizayn, animasiyalar və mobil görünüş |
| public/app.js | İnteraktiv davranışlar |
| public/profiles.js | Nümunə profillərin siyahısı |
| public/assets/ | Şəkillər və şriftlər |
| server.js | HTTP serveri və sağlamlıq yoxlaması |
| docs/design/ | Layihə üçün təqdim edilmiş dizayn faylları |

[Hostinger-in rəsmi Node.js deploy təlimatı](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/)
