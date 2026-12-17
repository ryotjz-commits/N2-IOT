# N2 IOT — catatan integrasi langsung Cloudflare ↔ ESP32

## Status paket
Paket ini adalah **starter integrasi**, bukan rilis produksi. Dashboard lama masih memanggil kontrak `/api/*` dan Worker yang dikirim di chat memakai `/v1/*`. Jangan deploy dashboard/firmware ini untuk mengendalikan beban listrik sebelum route Worker, migrasi D1, autentikasi, TLS, dan uji perangkat selesai.

## Arsitektur yang dikunci
APK/dashboard → Cloudflare Worker + D1 → ESP32 polling HTTPS tiap 1,5 detik. Tidak ada Blynk.

## Isi tambahan
- `N2-IOT-MIGRATION-0002.sql`: menambah status empat relay, data sensor toren, dan antrean perintah.
- `WORKER-INTEGRATION-PATCH.js`: helper dan route untuk command queue, ack, state, dan daftar perangkat. Route ditulis sebagai blok contoh di dalam komentar agar tidak merusak Worker bila file dibuka; salin helper ke scope global dan buka komentar pada route block saat mengintegrasikan.
- `firmware/N2-IOT-ESP32/N2-IOT-ESP32.ino`: firmware awal untuk pairing, polling, ack, heartbeat, dan status empat relay.

## Urutan integrasi wajib
1. Backup Worker dan D1 produksi.
2. Pastikan base schema cocok dengan kolom yang dipakai Worker awal: `users`, `auth_sessions`, `houses`, `house_members`, `devices`, `device_state`, `pairing_codes`, `invitations`.
3. Jalankan migration 0002 satu kali pada D1 yang benar. Jangan jalankan ulang ALTER TABLE; jika sudah pernah diterapkan, periksa skema dahulu.
4. Integrasikan route patch ke Worker yang kamu kirim. Pastikan `device_state.online` dan `updated_at` memang ada.
5. Samakan frontend ke endpoint `/v1/*`. Kontrak login dashboard lama berbeda: frontend mengirim `username`, sedangkan Worker menerima `email`; form setup lama memakai `/api/auth/setup`, sedangkan Worker memakai `/v1/auth/register` dan mewajibkan email valid serta password minimal 12 karakter. Ini harus diperbaiki sebelum login dashboard berfungsi.
6. Pairing: login APK → buat pairing code melalui `POST /v1/devices/pairing-codes` dengan `{houseId}` → masukkan kode pada firmware → ESP32 memanggil `/v1/devices/pair` → simpan `deviceToken` pada Preferences/NVS.
7. Uji tanpa beban listrik terlebih dahulu. Pastikan polaritas relay dan pin benar. Setelah itu baru uji satu kanal dengan beban aman.

## Kontrak route patch
- APK: `POST /v1/device/commands` `{deviceId,channel,value}`
- APK darurat: `POST /v1/device/commands/all-off` `{deviceId}`
- ESP32: `GET /v1/device/commands/next` dengan `X-Device-Token`
- ESP32: `POST /v1/device/commands/ack` `{commandId,success,error?}`
- ESP32: `POST /v1/device/state` `{relays:{"0":0|1,...},tank:{level?,percent?},wifiRssi}`
- APK: `GET /v1/devices`

## Keamanan & batasan yang belum selesai
- Firmware contoh memakai `tls.setInsecure()` sementara untuk uji koneksi. Ini tidak memvalidasi sertifikat server. **Wajib ganti ke `tls.setCACert()` dengan root CA yang sesuai sebelum produksi.**
- Pin relay contoh GPIO 16–19 dan polaritas ACTIVE_LOW hanya placeholder. Cocokkan dengan papan relay yang benar-benar dipakai.
- Tombol fisik dan sensor toren belum dipetakan karena jenis sensor, pin, dan rangkaian belum dikonfirmasi.
- Perintah antrean memiliki status queued/delivered/executed/failed. Untuk produksi, tambahkan kebijakan kedaluwarsa command dan pemulihan command delivered saat ESP restart.
- Polling 1,5 detik berlaku per perangkat; pertimbangkan beban D1 bila perangkat bertambah.
- Dashboard lama memiliki timer/jadwal yang masih memakai `/api/timers`, `/api/schedules`, `/api/control`. Route timer/jadwal belum dimigrasikan dalam patch ini.

## Konfirmasi hardware sebelum final firmware
Catat model modul relay, apakah aktif LOW atau HIGH, pin GPIO yang sudah dipakai, dan tipe sensor toren (float switch / ultrasonik / lainnya). Jangan sambungkan listrik PLN selama tahap uji awal.
