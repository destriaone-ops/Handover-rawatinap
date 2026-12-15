# Handover Ruangan Sakura — RS Bhayangkara Bondowoso

Sistem **Serah Terima Perawat (Clinical Shift Handover)** 33 tempat tidur (Sakura 1–13) berbasis web dengan antarmuka **Obsidian Clinical Slate**, dukungan SBAR terstruktur, skor **Early Warning Score (EWS)** otomatis, pemantauan **Lama Rawat (LOS)** realtime, jadwal visite DPJP, sensus KRS/MRS, serta ekspor laporan PDF, Excel, dan ringkasan WhatsApp.

## Fitur Utama

- **Papan 33 Bed Interaktif (Grid & Tabel Ringkas)**: Pemantauan kapasitas kamar Sakura 1–13 yang dikelompokkan berdasarkan **Tim A (Sakura 1–4)**, **Tim B (Sakura 5–8)**, dan **Tim C (Sakura 9–13)**.
- **Lama Rawat & Visite Realtime**:
  - Perhitungan hari & jam rawat berjalan otomatis secara realtime dari tanggal masuk.
  - Peringatan visual otomatis ketika masa rawat mencapai **≥ Hari ke-4**.
  - Reset centang status visite DPJP secara otomatis saat pergantian tanggal.
  - Pencatatan pasien KRS mengikuti tanggal & jam keluar realtime.
- **SBAR, EWS & Tindak Lanjut Shift**: Formulir pengisian SBAR per pasien, kalkulasi EWS dari TTV, daftar *Pending Actions*, sesi serah terima antar shift (Pagi / Sore / Malam), serta arsip riwayat shift.
- **Lembar Dokter (Doctor Sheets) & Master DPJP**: Rekap pasien per dokter penanggung jawab dengan autosuggest nama DPJP terstandar.
- **Privasi & Keamanan RBAC**: Mode samaran (*Privacy Mask*) satu klik, kunci layar (*Screen Lock*), autentikasi berbasis peran (**Perawat / Nurse** & **Owner / Admin**), serta manajemen staf di panel keamanan.
- **Ekspor Laporan Siap Cetak**: Cetak langsung / unduh PDF, Excel (`.xlsx`), dan salin format ringkasan shift untuk WhatsApp.

## Teknologi

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion
- **Backend / Database**: Firebase Authentication, Cloud Firestore (`firestore.rules`), Express (`server.ts`)
- **Ekspor**: `jspdf`, `jspdf-autotable`, `xlsx`

## Menjalankan Template Ini Secara Lokal

### 1. Clone & Install Dependensi

```bash
git clone https://github.com/USERNAME/sakura-ward-handover.git
cd sakura-ward-handover
npm install
```

### 2. Konfigurasi Firebase

1. Buat project baru di [Firebase Console](https://console.firebase.google.com/), lalu aktifkan **Authentication** (Google & Email/Password) serta **Cloud Firestore**.
2. Salin `firebase-applet-config.example.json` menjadi `firebase-applet-config.json` lalu isi sesuai kredensial Web App Firebase Anda:

```bash
cp firebase-applet-config.example.json firebase-applet-config.json
```

> Catatan: Jika menggunakan database Firestore standar, isi `"firestoreDatabaseId": "(default)"`.

3. Deploy aturan keamanan Firestore dari `firestore.rules`:

```bash
firebase deploy --only firestore:rules
```

### 3. Konfigurasi Environment Variable

Salin `.env.example` menjadi `.env` bila Anda menjalankan server Express lokal atau ingin mengatur passcode cadangan Owner:

```bash
cp .env.example .env
```

### 4. Jalankan Development Server

```bash
npm run dev
```

Aplikasi akan berjalan pada `http://localhost:3000`.

## Build & Deploy ke Vercel

Proyek ini sudah dilengkapi `vercel.json` untuk routing SPA agar tidak terjadi halaman kosong (*blank page*) saat akses rute login maupun refresh halaman.

```bash
npm run build
```

Saat deploy ke Vercel:
1. Hubungkan repositori GitHub Anda ke Vercel.
2. Pastikan **Build Command** adalah `npm run build` dan **Output Directory** adalah `dist`.
3. Pastikan domain Vercel Anda ditambahkan ke **Authentication → Settings → Authorized domains** di Firebase Console agar login Google/Email berjalan lancar.

## Push ke GitHub

```bash
git init
git add .
git commit -m "feat: obsidian clinical slate UI & github template setup"
git branch -M main
git remote add origin https://github.com/USERNAME/sakura-ward-handover.git
git push -u origin main
```

> Sebelum melakukan push ke repositori publik, tinjau kembali `firebase-applet-config.json` dan pastikan file `.env` tidak ikut terunggah (`.env*` sudah masuk `.gitignore`).
