# ESB Shortcut Manager

Chrome Extension Manifest V3 untuk mempercepat navigasi form di website ESB ERP dengan keyboard shortcut fokus otomatis.

## Lokasi Extension
Folder extension terletak di: `esb-shortcut-manager/`

## Fitur Utama
1. **Element Picker**: Pemilihan elemen visual interaktif langsung di halaman ESB dengan pembuatan Primary & Fallback CSS Selector secara otomatis (anti `:nth-child`).
2. **Shortcut Manager**: Pemetaan keyboard shortcut kustom (misal: `Alt + Z`, `Alt + X`) untuk:
   - **Fokus (Input/Textarea)**: Memindahkan kursor dan auto-select teks.
   - **Klik (Checkbox/Radio/Button)**: Memicu klik langsung pada elemen interaktif.
3. **Menu Contekan Supplier (Quick Copy GR & Auto Macro)**:
   - Menampilkan daftar supplier, No Good Receive (GR), outlet/cabang, tanggal terima, item, serta nominal **Before Tax** dan **Nominal** bersih tanpa kolom SubTotal (anti-merged cell).
   - **Sekali Klik Salin**: Klik pada kotak GR langsung menyalin **hanya No GR** ke clipboard.
   - **Eksekusi Auto Input (1-Click)**: Tombol otomatisasi batch langsung di Side Panel browser.
   - **Visual Status Warna**: Baris yang berhasil disimpan otomatis berubah warna **HIJAU** (`✓ BERHASIL DISIMPAN`), dan yang gagal / tidak cocok berubah warna **MERAH** (`✕ GAGAL: [Alasan]`) sehingga baris yang bermasalah langsung diketahui untuk input manual.
4. **Playwright Automation Macro (`playwright-macro.js`)**:
   - Skrip Playwright Node.js eksternal untuk otomatisasi form input ESB secara headless/headful atau via Chrome CDP (`localhost:9222`).
   - Algoritma pencocokan cerdas: pembersihan awalan PT/CV/UD, aturan outlet khusus (misal: outlet `OTA` memprioritaskan nama `(OTA)`, outlet non-OTA memprioritaskan nama netral tanpa tanda kurung), dan pencarian nama tengah.
   - Validasi invoice total dengan toleransi pembulatan sebelum menyimpan.
5. **Activity Logs**: Pencatatan riwayat transaksi berhasil secara manual dengan tanggal & jam lokal (kapasitas maksimal 2.000 log, pencarian ID, dan filter tanggal).
6. **JSON Backup & Restore**: Ekspor dan impor seluruh konfigurasi shortcut, contekan, dan logs dengan validasi schema version serta pilihan mode *Merge* atau *Replace*.
7. **Modern Dark UI**: Tampilan Side Panel Chrome yang responsif, bersih, dan elegan.

