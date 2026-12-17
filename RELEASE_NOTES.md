# N2 IOT — Audit & perapian paket

## 10 Desember 2026
- Audit struktur ZIP, referensi aset, ID HTML, JavaScript, Service Worker, dan kontrak API.
- Menambahkan `css/novia-sidebar.css` dan `js/sidebar.js` ke precache Service Worker.
- Menaikkan cache ke `novia-home-pwa-r6-20261210`.
- Menyatukan dokumentasi agar jelas bahwa `index.html` adalah entry point dan file root tertentu adalah salinan tidak aktif.
- Menandai ketidakcocokan Worker contoh dengan kebutuhan frontend autentikasi, kontrol, timer, dan jadwal.

## Batas verifikasi
Sintaks dan struktur frontend diperiksa secara statis. Worker produksi, D1, Blynk, CORS produksi, autentikasi, dan relay ESP32 belum dapat diuji dari ZIP ini. File Worker contoh tidak boleh menggantikan Worker produksi.
