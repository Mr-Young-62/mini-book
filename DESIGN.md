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

## 7. Kebijakan Aset Ilustrasi 2D, Rak Buku, & Identitas Merek
- **Simbol & Wordmark Merek:** `BrandSymbol` (`src/components/BrandMark.tsx`, aset vektor `public/icons/brand-symbol.svg`) memadukan buku terbuka, daun botani `#B6F2C9`, dan pita penanda madu `#E8A224` di atas kapsul `#1B6D43` (`.brand-mark` pada `MainLayout.tsx` dan lockup horizontal `AuthPage.tsx`). Wordmark `src/assets/meeliefont-logo.png` (`684×256` setelah pemangkasan margin transparan) dirender utuh dengan `object-contain`, sementara ikon aplikasi terpasang (`public/icons/icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, Android adaptive mipmaps, iOS AppIcon, Tauri icons, dan `PlayStoreUpdateProgress.tsx`) mempertahankan emblem resmi MeelieFont secara konsisten.
- Seluruh ilustrasi 2D di `src/assets/` dan `src/components/LibraryIllustrations.tsx` diselaraskan warnanya dengan palet M3 Expressive Botanical (`#1B6D43`, `#E8A224`, `#7D4E7D`), duduk di atas halo radial hangat dan bayangan kontak elips agar tidak terlihat mengambang.
- Tampilan rak kayu berilustrasi 2D 9-slice (`src/assets/bookshelf/` dan `src/components/WoodenBookshelf.tsx`) aktif di menu `Rak Buku` dengan responsivitas grid dinamis untuk mobile (3 buku per baris) hingga desktop (4 sampai 6 buku per baris), dilengkapi bayangan rongga dalam (`.wooden-shelf-bay-ao`), efek miring fisik buku saat hover di desktop, serta prop lilin baca di slot kosong ujung baris terakhir.

## 8. Kontrol Form Custom & Kebijakan Komponen
- **Zero Native OS Pickers & Dialogs:** Dilarang memakai `<select>`, `<input type="date">`, atau dialog `window.confirm`/`window.alert`/`window.prompt` bawaan browser agar warna, radius, dan pengalaman mobile tetap 100% menyatu dengan tema Warm Paper.
- **Komponen Resmi & Arsitektur Modular:**
  - `src/components/DatePicker.tsx`: pemilih tanggal custom (popover portal di desktop, *bottom sheet* di mobile, dukungan `Tab` focus-trap, tombol panah antar hari, dan `Esc`).
  - `src/components/CategorySelect.tsx`: pemilih kategori dengan pencarian bawaan saat jumlah kategori besar.
  - `src/components/RoleSelect.tsx`: pemilih peran pengguna portal & opsi umum (`OptionSelect`, termasuk jadwal cadangan otomatis di Pengaturan).
  - `src/components/StockBadge.tsx` & `src/lib/books.ts`: indikator stok non-warna-saja (ikon status + `tabular-nums`) dan pemformat penulis terpusat di seluruh halaman.
  - Komponen halaman terpecah per tanggung jawab pada `src/components/{bookshelf,dashboard,loans,scanner,settings}/` serta pemuatan bertahap (`PAGE_BATCH_SIZE = 36`) untuk katalog besar pada `BookshelfPage.tsx`.
  - Kontrol urutan `Rak Buku` (`BookshelfPage.tsx`): popover custom `Terbaru`, `Judul A–Z`, dan `Stok siap`.
- **Aturan Portal & Fokus:** Popover di dalam kartu `overflow-hidden` wajib dirender lewat `createPortal(..., document.body)`. Jika berada di dalam modal ber-`useDialogA11y`, interceptor keyboard `Tab` pada fase *capture* harus menahan fokus di dalam popover terlebih dulu dan mengembalikan fokus ke tombol pemicu saat ditutup.

## 9. Pola UX, Umpan Balik & Pencegahan Kesalahan
- **Konfirmasi 2 Langkah & Anti Double-Tap:** Semua aksi destruktif (hapus catatan pinjaman, arsip buku, keluar akun, putuskan koneksi, hapus data JSON lokal) memakai konfirmasi inline/dialog 2 langkah dan mengunci tombol selama proses berjalan (`busyLoanId`, `signOutBusy`).
- **Toast & Undo:** Aksi pengembalian buku dan pengarsipan menyediakan toast konfirmasi dengan tombol `Urungkan` (durasi 7 detik); ekspor laporan CSV/JSON dan penyimpanan data juga memberi umpan balik toast yang jelas.
- **Error Inline Spesifik Kolom (`AuthPage.tsx`):** Validasi & galat autentikasi ditampilkan langsung di bawah kolom bermasalah (`Nama lengkap`, `Email`, `Password`, `Konfirmasi password`) lengkap dengan tombol mata lihat/sembunyikan password dan tautan pintas bergaris bawah (`Lupa password?`, `Daftar akun`, `Masuk`).
- **Navigasi Sticky Presisi & Keadaan Kosong:** Bar kategori mobile di `SettingsPage.tsx` menempel di bawah `.main-header` dengan pengukuran tinggi dinamis dan scroll terkalibrasi. Strip kategori Beranda disembunyikan saat katalog masih 0 buku agar fokus mengarah langsung ke CTA `Pindai ISBN`.
- **Skeleton Shimmer & Efisiensi:** Keadaan memuat memakai Warm Paper shimmer (`src/components/Skeleton.tsx`) dengan fallback statis pada `prefers-reduced-motion`; pencarian cepat memakai pintasan `/` (`useSearchShortcut`).
- **Disiplin Kode (`ponytail`):** Prioritaskan memanfaatkan utilitas, token CSS, dan pola komponen yang sudah ada sebelum menambah dependensi atau abstraksi baru.

## 10. Kontras WCAG AA/AAA Terverifikasi
Seluruh pasangan token warna aktif telah diuji kontrasnya:
- `#6B6257` (`on-surface-subtle`) di atas `#FAF7F0` (`surface`): **5.59:1** (PASS AA)
- `#6B6257` di atas `#EEE8DC` (`surface-container`): **4.90:1** (PASS AA)
- `#6B6257` di atas `#FFFEFB` (`surface-container-lowest`): **5.93:1** (PASS AA)
- `#5B5349` (`on-surface-variant`) di atas `#EEE8DC` (`surface-container`): **6.19:1** (PASS AA)
- `#FFFFFF` (`on-primary`) di atas `#1B6D43` (`primary`): **6.33:1** (PASS AA)
- `#FFFFFF` di atas `#B84A27` (`warning`): **5.19:1** (PASS AA)
- `#BA1A1A` (`error`) di atas `#FFDAD6` (`error-container`): **5.00:1** (PASS AA)
- `#FFFFFF` di atas `#BA1A1A` (`error`): **6.46:1** (PASS AA)
- `#042111` (`on-primary-container`) di atas `#B6F2C9` (`primary-container`): **13.43:1** (PASS AAA)
- `#3C0D02` (`on-warning-container`) di atas `#FFDAD0` (`warning-container`): **12.95:1** (PASS AAA)
