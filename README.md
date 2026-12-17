# N2 IOT — Dashboard Frontend (hasil audit 10 Desember 2026)

## File utama
- `index.html` adalah entry point GitHub Pages. Upload **isi folder proyek** ke root repository Pages, sehingga `index.html` berada langsung di root.
- Aset aktif berada di `css/`, `js/`, `assets/`, serta `sw.js` dan `manifest.json`.
- `dashboard.html` dan file JavaScript di root (`app.js`, `automation.js`, `connection-mode.js`) merupakan salinan/versi terpisah yang tidak dipanggil oleh `index.html`. Gunakan `index.html` sebagai halaman utama dan jangan mengedit salinan tersebut sebagai pengganti file di `js/`.

## Backend — WAJIB diselaraskan sebelum deploy produksi
Frontend aktif memanggil Worker di `https://YOUR-N2-IOT-WORKER.workers.dev` dan mengharapkan endpoint berikut:

- `POST /api/auth/setup`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/status`
- `POST /api/control`
- `GET /api/timers` dan endpoint timer yang dipakai `js/automation.js`
- `GET /api/schedules` dan endpoint schedule yang dipakai `js/automation.js`

File `cloudflare-worker/worker.js` dalam paket ini **hanya menyediakan `GET /api/status`**. File tersebut bukan Worker produksi lengkap dan tidak menyediakan autentikasi, kontrol relay, timer, schedule, maupun integrasi D1. Jangan deploy file ini dengan menggantikan Worker produksi. Gabungkan handler status secara hati-hati hanya setelah kontrak autentikasi dan CORS diselaraskan.

Status dan kontrol dari frontend mengirim header `Authorization: Bearer ...`. Karena itu Worker harus mengizinkan header `Authorization` pada preflight CORS dan metode `POST` selain `GET/OPTIONS`. Worker status yang disertakan sekarang belum memenuhi kontrak tersebut.

## Konfigurasi Blynk untuk handler status contoh
- `BLYNK_AUTH_TOKEN`: Secret berisi token perangkat.
- `BLYNK_BASE_URL`: Text berisi host regional Blynk, misalnya `https://sgp1.blynk.cloud`.

Token Cloudflare tidak boleh dimasukkan ke HTML, JavaScript, atau repository GitHub.

## Mode AP / Router
- AP membuka `http://192.168.4.1/`; HP harus sudah tersambung ke Wi-Fi AP ESP32.
- Router menerima alamat IPv4 ESP32 secara manual; HP dan ESP32 harus berada di jaringan yang sama.
- Mode ini hanya membuka dashboard lokal ESP32. Ini bukan bridge yang mengubah koneksi GitHub Pages ke API lokal.

## PWA dan cache
Service Worker `sw.js` menggunakan cache `novia-home-pwa-r6-20261210`. Daftar precache mencakup stylesheet sidebar dan script sidebar yang sebelumnya tertinggal. Cache bersifat network-first untuk aset satu origin dan fallback ke cache saat jaringan gagal.

## Checklist sebelum rilis
1. Pastikan Worker produksi memiliki semua endpoint di atas dan kontrak respons yang sesuai.
2. Pastikan CORS mengizinkan origin GitHub Pages, `Authorization`, `Content-Type`, serta metode yang diperlukan.
3. Uji login/setup, logout, status, setiap relay, timer, jadwal, dan penolakan sesi tidak valid.
4. Uji dengan ESP32 online/offline dan melalui jaringan seluler.
5. Uji AP dan Router secara terpisah.
6. Uji PWA online terlebih dahulu, lalu uji pemuatan offline.

**Peringatan:** audit statis file frontend tidak dapat membuktikan Worker produksi, D1, Blynk, atau relay fisik berfungsi. Jangan menganggap `deviceOnline` sebagai bukti kondisi kontak relay secara fisik.
