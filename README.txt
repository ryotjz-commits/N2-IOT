N2 IOT V5 - Paket Frontend Autentikasi

Isi paket:
- index.html: dashboard asli dengan versi cache asset diperbarui.
- js/app.js: dashboard + login, setup akun pertama, validasi session, logout, dan Bearer Token.
- js/automation.js: timer dan jadwal menggunakan Bearer Token.

Pemasangan:
1. Cadangkan index.html, js/app.js, dan js/automation.js yang lama.
2. Ganti ketiga file sesuai struktur folder di ZIP.
3. Pastikan Worker produksi novia-home-api telah berisi endpoint /api/auth/setup, /api/auth/login, /api/auth/me, /api/auth/logout dan mewajibkan Bearer Token untuk status/control/timer/schedule.
4. Jangan deploy Worker sebelum seluruh frontend siap.
5. Setelah frontend dan Worker sama-sama siap, deploy lalu buka dashboard dan buat akun pertama melalui opsi Pembuatan akun pertama. Setup secret dimasukkan langsung di form dan tidak disimpan di localStorage atau kode frontend.

Catatan: token session disimpan di localStorage sesuai rancangan bearer-token lintas GitHub Pages dan workers.dev. Jangan gunakan perangkat bersama tanpa logout.
