# TASK.md — ESB Shortcut Manager

## 1. Project Overview

Buat Chrome Extension bernama **ESB Shortcut Manager** menggunakan Chrome Extension Manifest V3.

Tujuan utama extension adalah mempercepat navigasi pengisian form di website ESB ERP dengan memberikan keyboard shortcut untuk memindahkan fokus ke elemen HTML tertentu.

**Prinsip utama:**
- Semua form tetap berada di website ESB.
- Extension hanya berfungsi sebagai shortcut controller.
- Tidak membuat form pengganti ESB.
- Tidak mengotomatisasi pengisian invoice.
- Tidak membutuhkan backend atau database eksternal.
- Semua konfigurasi dan log disimpan secara lokal.

## 2. Technology Stack

- Chrome Extension Manifest V3
- Vanilla JavaScript
- HTML5
- CSS3
- Chrome Storage API (`chrome.storage.local`)
- Chrome Side Panel API

Tidak menggunakan:
- React
- Vue
- Laravel
- Node.js backend
- Firebase
- MySQL
- SQLite
- Vite / Webpack
- NPM atau build tools

Extension harus bisa langsung dijalankan melalui Chrome dengan fitur Load Unpacked.

## 3. Core Features

### A. Element Picker

Buat fitur untuk memilih elemen HTML langsung dari halaman website ESB.

Alur penggunaan:

1. Pengguna membuka ESB.
2. Membuka Side Panel extension.
3. Menekan tombol `Select Element`.
4. Kursor masuk ke mode pemilihan elemen.
5. Ketika mouse diarahkan ke elemen, tampilkan highlight atau border.
6. Ketika elemen diklik, extension mengambil informasi elemen tersebut.

Informasi yang harus direkam:

- Tag Name
- ID
- Name
- Class
- Placeholder
- Aria-label
- Text Content
- CSS Selector
- Selector alternatif sebagai fallback

Tampilkan informasi elemen terpilih di Side Panel.

Ketentuan:
- Jangan sampai klik ketika memilih elemen menjalankan aksi asli elemen ESB.
- Sediakan tombol Cancel Selection.
- Mode pemilihan harus bisa digunakan pada elemen di dalam modal atau popup HTML ESB.
- Hindari selector yang hanya bergantung pada posisi DOM seperti nth-child.

### B. Shortcut Manager

Setiap elemen yang sudah dipilih dapat diberikan keyboard shortcut.

Contoh:

| Element | Shortcut | Action |
|---|---|---|
| Supplier Input | Alt + Z | Focus |
| Invoice Date | Alt + X | Focus |
| Reference Input | Alt + C | Focus |
| Item Search | Alt + V | Focus |
| Quantity Input | Alt + B | Focus |

Fitur:

1. Input nama shortcut.
2. Input kombinasi tombol keyboard.
3. Tombol Save Shortcut.
4. Daftar shortcut yang sudah dibuat.
5. Edit shortcut.
6. Delete shortcut.
7. Mencegah kombinasi shortcut yang duplikat.
8. Menampilkan shortcut yang sedang digunakan.

Untuk versi pertama, action cukup `FOCUS`.

Saat shortcut ditekan:
- Cari elemen berdasarkan selector yang tersimpan.
- Gunakan selector fallback jika selector utama gagal.
- Pastikan elemen tersedia dan terlihat.
- Jalankan `.focus()` pada elemen.
- Jika elemen tidak ditemukan, tampilkan notifikasi sederhana.

Tambahkan opsi `.select()` untuk memilih seluruh teks pada input jika elemen mendukungnya.

### C. Keyboard Listener

Buat sistem keyboard listener untuk menjalankan shortcut.

Ketentuan:

- Shortcut harus bekerja pada halaman ESB.
- Jangan mengganggu shortcut bawaan browser.
- Hindari shortcut saat pengguna sedang mengetik di input lain, textarea, atau contenteditable.
- Kecuali target shortcut memang elemen input yang sedang dituju.
- Gunakan kombinasi tombol yang dapat dikonfigurasi.
- Hindari listener ganda.
- Pastikan shortcut tidak berjalan dua kali akibat event yang sama.

Gunakan event `keydown` dan `preventDefault()` hanya ketika shortcut yang terdaftar benar-benar cocok.

### D. Local Storage

Gunakan `chrome.storage.local` sebagai penyimpanan utama.

Tidak perlu database eksternal.

Pisahkan penyimpanan menjadi tiga kelompok:

**1. Shortcuts**

Menyimpan:
- ID shortcut
- Nama elemen
- Kombinasi tombol
- Action
- Selector utama
- Selector fallback
- Metadata elemen

**2. Preferences**

Menyimpan:
- Preferensi extension
- Pengaturan tampilan
- Pengaturan lainnya

**3. Activity Logs**

Menyimpan riwayat transaksi yang berhasil dicatat pengguna.

Contoh struktur:

```json
{
  "logs": [
    {
      "id": "INV-00125",
      "date": "2026-11-19",
      "time": "09:30:00",
      "status": "success"
    }
  ]
}
```

Fitur Activity Logs:

- Input ID transaksi.
- Tombol Catat Berhasil.
- Otomatis mencatat tanggal dan waktu lokal.
- Menampilkan daftar riwayat transaksi.
- Pencarian berdasarkan ID.
- Filter berdasarkan tanggal.
- Hapus satu log.
- Hapus seluruh log dengan konfirmasi.

Jangan mencatat transaksi secara otomatis hanya karena pengguna menekan tombol Save di ESB.

Pengguna harus mengonfirmasi bahwa transaksi benar-benar berhasil sebelum log disimpan.

**Batas penyimpanan:**

- Maksimal 2.000 log terbaru.
- Jika melebihi batas, hapus log tertua.
- Jangan menyimpan data invoice lengkap.
- Gunakan `chrome.storage.local.getBytesInUse()` untuk memantau ukuran penyimpanan.

### E. JSON Import & Export

Buat fitur backup konfigurasi.

Export:
- Export semua shortcut.
- Export preferences.
- Export activity logs.
- Download dalam format `.json`.

Import:
- Memilih file JSON.
- Validasi struktur JSON.
- Menampilkan konfirmasi sebelum import.
- Menyediakan pilihan replace atau merge.
- Hindari data duplikat.

Format JSON harus memiliki version agar dapat dikembangkan pada versi extension berikutnya.

### F. User Interface

Buat UI Side Panel yang sederhana, modern, dan ringan.

Gunakan tema dark dengan desain minimalis.

Menu utama:

1. **Shortcuts**
   - Daftar shortcut.
   - Select Element.
   - Add Shortcut.
   - Edit dan Delete.

2. **Activity Logs**
   - Input ID transaksi.
   - Catat transaksi berhasil.
   - Riwayat transaksi.
   - Search dan filter tanggal.

3. **Settings**
   - Export JSON.
   - Import JSON.
   - Storage Usage.
   - Clear Data dengan konfirmasi.

Pastikan UI nyaman digunakan tanpa menutupi halaman ESB secara berlebihan.

## 4. Technical Requirements

Gunakan struktur file berikut:

```text
esb-shortcut-manager/
│
├── manifest.json
├── background.js
├── content.js
│
├── sidepanel.html
├── sidepanel.css
├── sidepanel.js
│
├── storage.js
├── element-picker.js
├── shortcut-manager.js
│
└── assets/
    └── icons/
```

Ketentuan teknis:

- Gunakan Manifest V3.
- Gunakan Chrome Side Panel API.
- Gunakan `chrome.storage.local`.
- Pisahkan tanggung jawab setiap file.
- Gunakan komunikasi message passing antara Side Panel, Background, dan Content Script.
- Jangan menggunakan `eval()`.
- Jangan menggunakan remote JavaScript.
- Gunakan permission seminimal mungkin.
- Jangan menyimpan konfigurasi hanya di memory JavaScript.
- Pastikan data tetap tersedia setelah browser ditutup dan dibuka kembali.

## 5. Important Edge Cases

Perhatikan beberapa kondisi berikut:

1. Elemen tidak ditemukan.
2. Elemen sudah tidak tersedia karena halaman berubah.
3. Elemen berada di dalam modal yang belum dibuka.
4. Elemen berada di dalam popup yang muncul secara dinamis.
5. Selector utama gagal tetapi selector fallback berhasil.
6. Halaman ESB melakukan rerender DOM.
7. Pengguna mengganti halaman.
8. Shortcut bentrok dengan shortcut browser.
9. Data JSON rusak atau tidak sesuai versi.
10. Extension direload.

Jika elemen berada di dalam modal, shortcut hanya perlu bekerja ketika modal sudah terbuka dan elemen tersedia.

Untuk popup berbasis HTML biasa, gunakan mekanisme pencarian elemen dinamis. Jika elemen berada di iframe atau shadow DOM, jelaskan batasannya dan tangani jika memungkinkan tanpa menambah kompleksitas berlebihan.

## 6. Testing & Acceptance Criteria

Extension dianggap selesai jika:

- [x] Bisa diinstal menggunakan Load Unpacked.
- [x] Side Panel dapat dibuka.
- [x] Bisa mengaktifkan Select Element.
- [x] Bisa memilih input di halaman ESB.
- [x] Elemen terpilih menampilkan informasi selector.
- [x] Bisa memberikan shortcut Alt + Z.
- [x] Shortcut berhasil memindahkan fokus ke elemen.
- [x] Bisa menyimpan beberapa shortcut.
- [x] Shortcut tetap tersedia setelah browser direstart.
- [x] Bisa edit dan delete shortcut.
- [x] Bisa memilih elemen di dalam modal setelah modal dibuka.
- [x] Bisa mencatat ID transaksi berhasil.
- [x] Log menampilkan tanggal dan waktu.
- [x] Bisa mencari log berdasarkan ID.
- [x] Bisa export dan import JSON.
- [x] Data tidak hilang ketika Side Panel ditutup.
- [x] Tidak ada error JavaScript yang mengganggu fungsi utama.

## 7. Development Instructions

Kerjakan seluruh extension sampai berfungsi.

Jangan hanya membuat desain UI atau mockup.

Urutan pengerjaan:

1. Buat seluruh struktur file.
2. Implementasikan Manifest V3.
3. Implementasikan Side Panel.
4. Implementasikan Element Picker.
5. Implementasikan Shortcut Manager.
6. Implementasikan Keyboard Listener.
7. Implementasikan Local Storage.
8. Implementasikan Activity Logs.
9. Implementasikan JSON Import & Export.
10. Lakukan pengecekan integrasi seluruh fitur.

Jika ada error, perbaiki sebelum menyatakan pekerjaan selesai.

Jangan menambahkan fitur yang tidak diminta.

Setelah selesai, berikan:
- Penjelasan struktur project.
- Cara instalasi.
- Cara menggunakan Select Element.
- Cara menambahkan shortcut.
- Cara backup dan restore JSON.
- Daftar keterbatasan teknis yang masih ada.

**Target akhir:** extension ringan yang memungkinkan pengguna memilih elemen HTML di website ESB, menyimpan kombinasi keyboard shortcut, dan memindahkan fokus ke elemen tersebut hanya dengan menekan shortcut.