# TV Sponsorship & Commitment Tracker

Aplikasi web untuk membantu pasukan penyiaran TV (Content Team) mengurus **Sponsorship Memo**, mengekstrak maklumat tajaan TV daripada dokumen PDF secara automatik, serta memantau pelaksanaan komitmen siaran dan kos produksi dengan mudah.

---

## Pautan Aplikasi (Buka Terus)

Klik pautan di bawah untuk terus menggunakan aplikasi ini tanpa perlu memasang apa-apa:

- **Aplikasi Rasmi:** https://ais-pre-hyxmdk26sz3pcqzkujvgmy-994755270082.asia-southeast1.run.app

---

## Apa yang Aplikasi Ini Boleh Lakukan?

1. **Dashboard Utama Mengikut Program TV**
   - Pilih program aktif di bahagian sisi kiri (contoh: *Buletin Utama (TV3)*, *Malaysia Hari Ini (TV3)*, atau *Majalah 3 (TV3)*).
   - Lihat jumlah pelaburan airtime TV, kos produksi TV, nilai media keseluruhan, dan bilangan kempen aktif secara automatik.
   - Cari rekod mengikut nama klien atau kod memo, serta tapis mengikut status (*Belum Siar*, *Sedang Berjalan*, atau *Selesai*).

2. **Muat Naik Sponsorship Memo (PDF) & Pengekstrakan Automatik**
   - Seret dan lepas fail PDF Sponsorship Memo rasmi (atau pilih fail daripada komputer).
   - Sistem membaca dokumen PDF secara automatik untuk mengeluarkan maklumat am memo, senarai program di bahagian **TV Benefit**, dan kos produksi bertanda **Property: TV** sahaja (bahagian Digital, Print & OOH diabaikan).

3. **Semak & Sahkan Data Ekstrakan**
   - Paparan sebelah-menyebelah antara dokumen memo dan borang data yang boleh disunting.
   - Custodian boleh menyemak kod memo, nama klien, nilai investment, menambah program TV tambahan jika perlu, dan mengesahkan rekod sebelum disimpan.

4. **Penjejakan Komitmen & Log Pelaksanaan**
   - Kemas kini status setiap komitmen siaran (*Belum Siar*, *Sedang Berjalan*, *Selesai*), tarikh siaran sebenar, bilangan unit kapsul/segmen yang telah disiarkan, dan catatan.
   - Setiap kemas kini akan direkodkan secara automatik di dalam **Log Aktiviti & Kemas Kini**.

5. **Senarai Memo Keseluruhan**
   - Lihat semua Sponsorship Memo merentas semua program TV dalam satu senarai lengkap, termasuk pilihan untuk memadam rekod yang tidak diperlukan.

---

## Cara Guna Secara Ringkas

1. Buka aplikasi melalui [pautan ini](https://ais-pre-hyxmdk26sz3pcqzkujvgmy-994755270082.asia-southeast1.run.app).
2. Di **Dashboard Utama**, pilih program TV yang ingin dipantau atau klik **Lihat Butiran** pada mana-mana klien untuk mengemas kini log siaran.
3. Untuk menambah memo baharu, klik butang **+ Upload Memo**, muat naik fail PDF memo, kemudian klik **Proses & Ekstrak Data TV**.
4. Semak maklumat yang diekstrak pada skrin pengesahan dan klik **Sahkan & Simpan Rekod**.

> **Nota Simpanan Data:** Rekod yang anda simpan atau kemas kini disimpan terus dalam pelayar web (*browser local storage*) pada peranti yang digunakan.

---

## Cara Jalankan Secara Tempatan (Untuk Pembangun)

Sekiranya anda ingin menjalankan projek ini di komputer sendiri:

1. Muat turun repositori ini dan pasang pakej yang diperlukan:
   ```bash
   npm install
   ```
2. Salin fail `.env.example` kepada `.env` dan masukkan kunci API Gemini anda:
   ```env
   GEMINI_API_KEY="kunci_api_anda"
   ```
3. Jalankan pelayan pembangunan:
   ```bash
   npm run dev
   ```
4. Buka pelayar web dan layari `http://localhost:3000`.
