/* ============================================================================
 * FILE 1: config.js
 * Pengaturan Utama Portal HIMA HKI — Kabinet Al-Hikam 2026–2027
 * ============================================================================ */

window.APP_CONFIG = {
  // PENTING: Ganti teks di dalam tanda kutip di bawah dengan URL Web App Google Apps Script kamu
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbzBMYC7Soot5plTmL4Msoa12teHxxLq3-BXvxnf6SNYu_-newrl7y9BX-lTyoHjH2tK/exec',

  // Identitas Portal
  APP_NAME: 'HIMA HKI',
  CABINET_NAME: 'Kabinet Al-Hikam 2026–2027',
  SUBTITLE: 'Portal Operasional Internal',

  // Batas aman ukuran file ke Google Drive lewat Apps Script (15 MB)
  MAX_FILE_SIZE_MB: 15,
  MAX_FILE_SIZE_BYTES: 15 * 1024 * 1024,

  // Tautan Eksternal Organisasi
  EXTERNAL_LINKS: {
    transparansiDana: 'https://docs.google.com/spreadsheets/d/1RjY8JjLz62TUK2CCI0E35Ir9rL66vly-UiixQ0jRlc4/edit?usp=sharing',
    whatsapp: 'https://wa.me/6287816718226',
    telegram: 'https://t.me/himahki_stdiis',
    email: 'himahkistdiis@gmail.com',
  },

  // Pengelompokan Role (sama persis dengan backend Apps Script)
  ROLES: {
    SEKRETARIS: ['Sekretaris Umum', 'Wakil Sekretaris'],
    SEKRETARIS_UMUM: ['Sekretaris Umum'],
    BENDAHARA: ['Bendahara Umum', 'Wakil Bendahara'],
    MEDIA: ['Admin Media'],
    PSDM: ['Admin PSDM'],
    TIDAK_BOLEH_AJUKAN_SURAT: ['Sekretaris Umum', 'Wakil Sekretaris'],
  },

  // Role pengelola template per fitur
  TEMPLATE_ADMINS: {
    surat: ['Sekretaris Umum', 'Wakil Sekretaris'],
    proposal: ['Sekretaris Umum', 'Wakil Sekretaris'],
    lpj: ['Sekretaris Umum', 'Wakil Sekretaris'],
    dana: ['Bendahara Umum', 'Wakil Bendahara'],
    konten: ['Admin Media'],
  },

  // Pilihan Jenis Surat
  JENIS_SURAT_OPTIONS: [
    'Pengumuman/Instruksi/Edaran',
    'Undangan/Panggilan',
    'Notulen/Berita Acara',
    'Surat Mandat/Surat Kuasa',
    'Surat Keputusan (SK)',
    'Perjanjian/Kerjasama',
    'Kepengurusan/Dosen Profesional',
    'Kemahasiswaan',
    'Permohonan/Pengajuan Rekom',
    'Surat Keterangan',
    'Surat Pengaduan',
    'Konfirmasi/Balasan',
    'Surat Tugas',
    'Surat Pengantar',
    'Surat Peringatan (SP)',
    'Surat Penghargaan',
    'Surat Pernyataan',
    'Lain-lain',
  ],

  // Pilihan Jenis Konten Media
  JENIS_KONTEN_OPTIONS: [
    'Desain Publikasi',
    'Desain Dokumentasi',
    'Desain Administrasi',
    'Desain Acara',
    'Desain Media Sosial',
    'Video atau Reels',
    'Lainnya',
  ],

  // Pilihan Urgensi Konten
  URGENSI_OPTIONS: [
    'Normal',
    'Mendesak',
    'Sangat Mendesak',
  ],
};