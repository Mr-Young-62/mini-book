# MeelieFont Design System (`DESIGN.md`)

Dokumen ini menjadi sumber arah visual resmi (*style direction*) untuk seluruh antarmuka web dan mobile **MeelieFont Mini Library**.

## 1. Identitas & Karakter
- **Konsep:** *Editorial Botanical Reading Room* (ruang baca yang hangat, rapi, ceria tanpa berlebihan, dan tidak membosankan).
- **Tes Identitas:** Apabila logo dihapus, aplikasi tetap langsung dikenali sebagai perangkat pengelola perpustakaan lewat paduan warna daun hutan, aksen madu hangat seperti pembatas buku, tipografi serif editorial pada judul buku, dan ilustrasi 2D ruang baca.

## 2. Three Dials
- **ENERGY: 2 (Balanced):** Ramah dan hidup lewat warna aksen Warm Honey serta tombol taktil, tetap tenang agar sampul buku menjadi fokus utama.
- **RHYTHM: 2 (Consistent with breaks):** Bagian utama memakai komposisi bervariasi (carousel buku -> panel sirkulasi -> daftar aktivitas / laporan asimetris) agar tidak jatuh ke grid kartu seragam.
- **MOTION: 2 (Functional & tactile):** Transisi pindah tab, modal/bottom sheet, toast masuk/keluar, stagger daftar, dan tombol morph simpan; tanpa animasi hiasan berulang (*endless loop*).

## 3. Sistem Warna (Material Design 3 Expressive Botanical Warm Paper, Proporsi 60-30-10)
- **Tema Aktif:** *Fixed Warm Reading Room* (latar kertas linen hangat `#faf7f0` agar selaras dengan kayu rak, kertas krem ilustrasi, dan membuat sampul buku fisik menonjol).
- **60% Netral & Permukaan (Warm Paper / Linen):**
  - `--color-surface`: `#faf7f0`
  - `--color-surface-sidebar`: `#f2ede2`
  - `--color-surface-container-lowest`: `#fffefb`
  - `--color-surface-container-low`: `#f7f3ea`
  - `--color-surface-container`: `#eee8dc`
  - `--color-surface-container-high`: `#e6dfd1`
  - `--color-surface-container-highest`: `#ddd5c5`
  - `--color-outline-variant`: `#dfd7c7`
  - `--color-on-surface` (`#1f1b16`), `--color-on-surface-body` (`#352f28`), `--color-on-surface-variant` (`#5b5349`), `--color-on-surface-subtle` (`#6b6257`) dengan kontras WCAG AA/AAA terverifikasi.
- **30% Primary Botanical Green & Expressive Complementary (`Tertiary` + `Sky` / `Peach`):**
  - `--color-primary`: `#1b6d43` (`--color-primary-container`: `#b6f2c9`, `--color-on-primary-container`: `#042111`)
  - `--color-tertiary`: `#7d4e7d` (`--color-tertiary-container`: `#fad8f8`, `--color-on-tertiary-container`: `#310b33`) untuk aksen arsip, ekspor laporan, status pengembalian, dan variasi badge.
  - **Extended Harmonized Roles (`src/lib/categoryColor.ts`):** `--color-sky` (`#00687c` / `#c2ebf5` / `#001f26`) dan `--color-peach` (`#a04124` / `#ffdad0` / `#3b0b00`) untuk rotasi 5 warna tile kategori Beranda, badge kategori, dan batang distribusi Laporan tanpa bentrok.
- **10% Secondary Warm Honey (Aksen CTA Utama & Status Dipinjam):**
  - `--color-secondary`: `#e8a224` (`--color-secondary-container`: `#ffdf9e`, `--color-on-secondary-container`: `#2a1800`)
  - Dibatasi untuk tombol aksi utama (`Tambah buku`, `Simpan ke rak`, tombol tengah Pindai mobile) serta status sedang dipinjam.
- **Semantik Kejadian Nyata:**
  - `--color-warning`: `#b84a27` (`#ffdad0` / `#3c0d02`) khusus pinjaman terlambat dan peringatan jaringan.
  - `--color-error`: `#ba1a1a` (`#ffdad6` / `#410002`) khusus galat atau aksi destruktif.

## 4. Tipografi
- **Judul Halaman & Judul Buku (`Newsreader`):** Serif editorial dengan `font-optical-sizing: auto` pada `.page-title`, `.book-title`, dan `.book-title-lg` untuk memperkuat karakter literasi dan memisahkan tajuk koleksi dari kontrol UI.
- **Kontrol & Isi UI (`Plus Jakarta Sans`):** Sans-serif geometris yang bersih untuk tombol, navigasi, formulir, label, dan status stok.
- **Kode & Nomor (`JetBrains Mono` + `tabular-nums`):** Dikhususkan untuk nomor ISBN, tanggal, stok, dan hitungan agar angka tidak bergeser saat berubah.

## 5. Hierarki Permukaan, Radius Konsentris, & Tap Target
- **Kedalaman Tanpa Card-itis:** Kartu fokus utama memakai `bg-surface-container-lowest` + shadow tipis, sedangkan panel pendukung/sekunder memakai tingkat kontainer tonal (`bg-surface-container-low` + border halus). Hindari garis warna dekoratif di sisi kiri kartu.
- **Sudut Konsentris & M3 Expressive Pill Buttons:** Seluruh tombol aksi, navigasi, ikon tutup, dan kolom pencarian utama memakai kapsul penuh (`rounded-full`). Kontainer luar dan elemen dalam menjaga selisih padding (`outer radius = inner radius + padding`), contoh wadah pencarian `Rak Buku` memakai `rounded-[22px] p-1.5` membungkus select `rounded-[16px]`. Tile ikon kategori Beranda berukuran besar (`56px`/`64px`, `rounded-[20px]`) dengan jarak rapat (`6px`–`8px`).
- **Target Sentuh M3 & Status Nonaktif:** Navbar bawah mobile ditingkatkan ke minimal `60px` (`mobile-bottom-tab`, tombol pindai tengah `52px`), header mobile `62px`, serta tombol dan searchbar utama `46px–52px` (`.touch-target` minimal `48x48px`), dan kondisi `disabled` diseragamkan di `opacity: 0.38`.

## 6. Spesifikasi Motion (60fps & `prefers-reduced-motion`)
- **Lima Kurva Resmi:**
  - `--motion-decelerate`: `cubic-bezier(0.05, 0.7, 0.1, 1.0)` (M3 Emphasized Decelerate untuk elemen masuk).
  - `--motion-accelerate`: `cubic-bezier(0.3, 0.0, 0.8, 0.15)` (M3 Emphasized Accelerate untuk elemen keluar, ~30% lebih singkat dari durasi masuk).
  - `--motion-standard`: `cubic-bezier(0.2, 0.0, 0.0, 1.0)` (M3 Standard untuk transisi di dalam layar).
  - `--motion-snappy`: `cubic-bezier(0.22, 1, 0.36, 1)` (`easeOutQuint` untuk hover, press, dan mikro-interaksi).
  - `--motion-move`: `cubic-bezier(0.4, 0.0, 0.2, 1.0)` (`ease-in-out` untuk indikator tab yang bergeser).
- **Aturan Mikro-interaksi:** Efek tekan global `scale(0.97)` dengan *squash & stretch* pada tombol CTA, tile kategori Beranda (`.category-tile-squash`), tombol morph simpan, serta indikator pil geser (`.segmented-pill-fill` dan `.mobile-nav-indicator-fill` saat berpindah tab); dialog masuk dari `scale(0.95)` tanpa pantulan (*no bounce*), *follow-through* isi modal `45ms`, daftar bertahap `.stagger-row` `45ms`, *anticipation + blur cross-fade* pada tombol simpan buku, dan `will-change: transform` hanya pada lapisan bergerak aktif. Hover dibatasi dalam `@media (hover: hover) and (pointer: fine)`. Seluruh gerak non-esensial berhenti saat `prefers-reduced-motion: reduce`.

## 7. Kebijakan Aset Ilustrasi 2D & Rak Buku
- Seluruh ilustrasi 2D di `src/assets/` dan `src/components/LibraryIllustrations.tsx` diselaraskan warnanya dengan palet M3 Expressive Botanical (`#1B6D43`, `#E8A224`, `#7D4E7D`), duduk di atas halo radial hangat dan bayangan kontak elips agar tidak terlihat mengambang.
- Tampilan rak kayu berilustrasi 2D 9-slice (`src/assets/bookshelf/` dan `src/components/WoodenBookshelf.tsx`) aktif di menu `Rak Buku` dengan responsivitas grid dinamis untuk mobile (3 buku per baris) hingga desktop (4 sampai 6 buku per baris), dilengkapi bayangan rongga dalam (`.wooden-shelf-bay-ao`), efek miring fisik buku saat hover di desktop, serta prop lilin baca di slot kosong ujung baris terakhir.
