// Model Data Dummy Kitasedekah.id

/**
 * adminUsers — daftar akun internal admin.
 * Field `password` di sini hanya untuk prototype demo.
 * Pada backend nyata, gunakan hash (bcrypt/argon2) dan jangan simpan plain text.
 */
export const adminUsers = [
  {
    id: 'USR-001',
    name: 'Ahmad Fauzi',
    email: 'ahmad.fauzi@kitasedekah.id',
    password: 'demo123', // DEMO ONLY — ganti dengan auth backend
    role: 'Admin Sedekah',
    status: 'Aktif',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80',
    joinedDate: '12 Jan 2025',
    phone: '0812-3456-7890',
    address: 'Jl. Merdeka No. 45, Bogor Tengah, Jawa Barat',
    bio: 'Pengelola program kampanye donasi, verifikasi transaksi pembayaran, dan laporan kas sedekah.',
    totalDonated: 750000,
    donationsCount: 3
  },
  {
    id: 'USR-002',
    name: 'Budi Santoso',
    email: 'budi.santoso@kitasedekah.id',
    password: 'demo123', // DEMO ONLY
    role: 'Admin Konten',
    status: 'Aktif',
    avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=120&q=80',
    joinedDate: '15 Mei 2025',
    phone: '0819-7766-5544',
    address: 'Jl. Sukajadi No. 88, Cibinong, Bogor',
    bio: 'Pengelola konten publikasi, artikel kabar penyaluran, dokumentasi lapangan, dan media sosial yayasan.',
    totalDonated: 250000,
    donationsCount: 1
  }
]

/**
 * initialUsers — daftar akun pengurus internal berizin akses (2 Aktor: Admin Sedekah & Admin Konten).
 */
export const initialUsers = [...adminUsers]

/**
 * seedDonors — data profil donatur (CRM donatur tanpa akun/login).
 */
export const seedDonors = [
  {
    id: 'DON-001',
    name: 'Nadia Putri',
    email: 'nadia.putri@gmail.com',
    role: 'Donatur (Tamu/Guest)',
    status: 'Aktif',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=120&q=80',
    joinedDate: '16 Okt 2026',
    phone: '0857-1234-9988',
    address: 'Perumahan Yasmin Sektor 3, Bogor Barat',
    bio: 'Donatur rutin sedekah paket pangan dhuafa dan beasiswa santri tahfidz Qur’an (Donasi langsung tanpa login).',
    totalDonated: 850000,
    donationsCount: 4
  },
  {
    id: 'DON-002',
    name: 'Rizky Maulana',
    email: 'rizky.m@yahoo.com',
    role: 'Donatur (Tamu/Guest)',
    status: 'Aktif',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80',
    joinedDate: '10 Sep 2026',
    phone: '0812-9988-7766',
    address: 'Jl. Surya Kencana No. 70, Bogor',
    bio: 'Donatur program air bersih dan infrastruktur sanitasi desa (Donasi langsung tanpa login).',
    totalDonated: 400000,
    donationsCount: 2
  }
]

export const paymentChannels = [
  {
    id: 'qris',
    name: 'QRIS Dinamis',
    type: 'Instant QR / E-Wallet',
    fee: 'Rp 0',
    provider: 'Payment Gateway Sandbox (Midtrans/Xendit)',
    settlement: 'Otomatis Real-time',
    status: 'Online',
    icon: 'QrCode'
  },
  {
    id: 'bca_va',
    name: 'BCA Virtual Account',
    type: 'Bank Transfer (VA)',
    fee: 'Rp 0',
    provider: 'Payment Gateway Sandbox (Midtrans/Xendit)',
    settlement: 'Otomatis Real-time',
    status: 'Online',
    icon: 'Landmark'
  },
  {
    id: 'mandiri_va',
    name: 'Mandiri Virtual Account',
    type: 'Bank Transfer (VA)',
    fee: 'Rp 0',
    provider: 'Payment Gateway Sandbox (Midtrans/Xendit)',
    settlement: 'Otomatis Real-time',
    status: 'Online',
    icon: 'Landmark'
  },
  {
    id: 'bri_va',
    name: 'BRI Virtual Account',
    type: 'Bank Transfer (VA)',
    fee: 'Rp 0',
    provider: 'Payment Gateway Sandbox (Midtrans/Xendit)',
    settlement: 'Otomatis Real-time',
    status: 'Online',
    icon: 'Landmark'
  },
  {
    id: 'gopay',
    name: 'GoPay / ShopeePay',
    type: 'E-Wallet Direct',
    fee: 'Rp 0',
    provider: 'Payment Gateway Sandbox (Midtrans/Xendit)',
    settlement: 'Otomatis Real-time',
    status: 'Online',
    icon: 'CreditCard'
  }
]

export const programs = [
  {
    id: 'PG-001',
    title: 'Paket Pangan untuk Keluarga',
    category: 'Bantuan Pangan',
    target: 25000000,
    collected: 18450000,
    days: 8,
    status: 'Aktif',
    image: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85',
    donors: 2,
    description: 'Penyaluran paket bahan pokok bergizi untuk 100+ keluarga dhuafa dan prasejahtera di pelosok Jawa Barat guna menjamin ketersediaan pangan bergizi.'
  },
  {
    id: 'PG-002',
    title: 'Beasiswa Santri Penghafal Qur’an',
    category: 'Pendidikan',
    target: 40000000,
    collected: 27600000,
    days: 14,
    status: 'Aktif',
    image: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85',
    donors: 3,
    description: 'Bantuan biaya SPP, fasilitas asrama, dan perlengkapan belajar santri yatim dhuafa penghafal Al-Qur’an di pesantren pedesaan binaan.'
  },
  {
    id: 'PG-003',
    title: 'Air Bersih untuk Desa Harapan',
    category: 'Infrastruktur',
    target: 30000000,
    collected: 30000000,
    days: 0,
    status: 'Tercapai',
    image: 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=900&q=85',
    donors: 1,
    description: 'Pengeboran sumur sedalam 40 meter, pemasangan pipa jaringan, dan instalasi tandon air komunal untuk 150 KK di kawasan rawan kekeringan.'
  },
  {
    id: 'PG-004',
    title: 'Layanan Medis Keliling Dhuafa',
    category: 'Kemanusiaan',
    target: 20000000,
    collected: 9800000,
    days: 21,
    status: 'Aktif',
    image: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=900&q=85',
    donors: 1,
    description: 'Pemeriksaan kesehatan gratis, pengobatan dasar, dan konsultasi dokter bagi lansia serta anak-anak di daerah pelosok yang sulit akses puskesmas.'
  }
]

export const donations = [
  {
    id: 'KS-24081',
    donor: 'Nadia Putri',
    phone: '0812-9844-1290',
    waNotified: false,
    program: 'Paket Pangan untuk Keluarga',
    amount: 250000,
    date: '16 Okt 2026, 14:28',
    method: 'BCA Virtual Account',
    channel: 'bca_va',
    gatewayRef: 'PGW-BCA-948102',
    gatewayStatus: 'Pending',
    status: 'Menunggu',
    notes: 'Semoga berkah untuk keluarga penerima'
  },
  {
    id: 'KS-24080',
    donor: 'Hamba Allah',
    phone: '0813-8822-7711',
    waNotified: true,
    program: 'Beasiswa Santri Penghafal Qur’an',
    amount: 500000,
    date: '16 Okt 2026, 13:52',
    method: 'QRIS Dinamis',
    channel: 'qris',
    gatewayRef: 'PGW-QRS-882319',
    gatewayStatus: 'Settlement',
    status: 'Terverifikasi',
    notes: 'Untuk beasiswa adik-adik santri tercinta'
  },
  {
    id: 'KS-24079',
    donor: 'Rizky Maulana',
    phone: '0857-1920-3344',
    waNotified: true,
    program: 'Paket Pangan untuk Keluarga',
    amount: 100000,
    date: '16 Okt 2026, 12:40',
    method: 'Mandiri Virtual Account',
    channel: 'mandiri_va',
    gatewayRef: 'PGW-MND-771239',
    gatewayStatus: 'Settlement',
    status: 'Terverifikasi',
    notes: 'Bismillah berkah'
  },
  {
    id: 'KS-24078',
    donor: 'Anonim',
    phone: '0878-4455-6677',
    waNotified: false,
    program: 'Air Bersih untuk Desa Harapan',
    amount: 150000,
    date: '15 Okt 2026, 19:14',
    method: 'GoPay / ShopeePay',
    channel: 'gopay',
    gatewayRef: 'PGW-GPY-661021',
    gatewayStatus: 'Expired',
    status: 'Ditolak',
    notes: 'Waktu pembayaran kedaluwarsa'
  },
  {
    id: 'KS-24077',
    donor: 'Siti Rahmah',
    phone: '0812-7788-9900',
    waNotified: true,
    program: 'Beasiswa Santri Penghafal Qur’an',
    amount: 1000000,
    date: '15 Okt 2026, 17:02',
    method: 'BCA Virtual Account',
    channel: 'bca_va',
    gatewayRef: 'PGW-BCA-551980',
    gatewayStatus: 'Settlement',
    status: 'Terverifikasi',
    notes: 'Sedekah atas nama orang tua'
  },
  {
    id: 'KS-24076',
    donor: 'Ahmad Fauzi',
    phone: '0819-3322-1100',
    waNotified: false,
    program: 'Layanan Medis Keliling Dhuafa',
    amount: 300000,
    date: '15 Okt 2026, 10:15',
    method: 'QRIS Dinamis',
    channel: 'qris',
    gatewayRef: 'PGW-QRS-440912',
    gatewayStatus: 'Pending',
    status: 'Menunggu',
    notes: 'Semoga lekas sembuh para dhuafa'
  },
  {
    id: 'KS-24075',
    donor: 'Komunitas Jamaah Bogor',
    phone: '0812-1000-0001',
    waNotified: true,
    program: 'Paket Pangan untuk Keluarga',
    amount: 18350000,
    date: '10 Okt 2026, 09:00',
    method: 'QRIS Dinamis',
    channel: 'qris',
    gatewayRef: 'PGW-QRS-330101',
    gatewayStatus: 'Settlement',
    status: 'Terverifikasi',
    notes: 'Akumulasi sedekah batch awal paket pangan'
  },
  {
    id: 'KS-24074',
    donor: 'Muhsinin Peduli Santri',
    phone: '0812-1000-0002',
    waNotified: true,
    program: 'Beasiswa Santri Penghafal Qur’an',
    amount: 26100000,
    date: '08 Okt 2026, 11:30',
    method: 'BCA Virtual Account',
    channel: 'bca_va',
    gatewayRef: 'PGW-BCA-330102',
    gatewayStatus: 'Settlement',
    status: 'Terverifikasi',
    notes: 'Akumulasi sedekah batch awal beasiswa santri'
  },
  {
    id: 'KS-24073',
    donor: 'Wakaf Warga Ciampea',
    phone: '0812-1000-0003',
    waNotified: true,
    program: 'Air Bersih untuk Desa Harapan',
    amount: 30000000,
    date: '02 Okt 2026, 15:20',
    method: 'Mandiri Virtual Account',
    channel: 'mandiri_va',
    gatewayRef: 'PGW-MND-330103',
    gatewayStatus: 'Settlement',
    status: 'Terverifikasi',
    notes: 'Pendanaan penuh sumur bor Desa Harapan'
  },
  {
    id: 'KS-24072',
    donor: 'Hamba Allah',
    phone: '0812-1000-0004',
    waNotified: true,
    program: 'Layanan Medis Keliling Dhuafa',
    amount: 9800000,
    date: '01 Okt 2026, 08:45',
    method: 'GoPay / ShopeePay',
    channel: 'gopay',
    gatewayRef: 'PGW-GPY-330104',
    gatewayStatus: 'Settlement',
    status: 'Terverifikasi',
    notes: 'Akumulasi dukungan layanan medis keliling'
  }
]

export const distributions = [
  {
    id: 'SL-009',
    program: 'Paket Pangan untuk Keluarga',
    recipient: '42 keluarga dhuafa — Cibinong',
    category: 'Fakir Miskin & Dhuafa',
    bastRef: 'BAST/2026/SL-009',
    beneficiaryCount: 42,
    amount: 6200000,
    date: '12 Okt 2026',
    status: 'Tersalurkan',
    documentation: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85',
    notes: 'Penyaluran paket beras, minyak goreng, telur, dan lauk siap saji bagi warga lansia dan janda dhuafa di RT 03 Cibinong.'
  },
  {
    id: 'SL-008',
    program: 'Beasiswa Santri Penghafal Qur’an',
    recipient: '20 santri binaan — Bogor',
    category: 'Santri & Pendidikan',
    bastRef: 'BAST/2026/SL-008',
    beneficiaryCount: 20,
    amount: 4500000,
    date: '09 Okt 2026',
    status: 'Tersalurkan',
    documentation: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85',
    notes: 'Penyerahan beasiswa pendidikan semester ganjil dan bingkisan mushaf Al-Qur’an bagi 20 santri binaan berprestasi.'
  },
  {
    id: 'SL-007',
    program: 'Air Bersih untuk Desa Harapan',
    recipient: 'Warga Desa Sukamaju (150 KK)',
    category: 'Fasilitas Umum & Sanitasi',
    bastRef: 'BAST/2026/SL-007',
    beneficiaryCount: 150,
    amount: 12000000,
    date: '03 Okt 2026',
    status: 'Tersalurkan',
    documentation: 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=900&q=85',
    notes: 'Peresmian instalasi sumur bor dan keran umum untuk memfasilitasi kebutuhan air bersih 150 KK di Desa Sukamaju.'
  }
]

export const activities = [
  {
    id: 'ACT-001',
    title: 'Penyaluran Paket Pangan Berkah',
    date: '12 Oktober 2026',
    location: 'Cibinong, Bogor',
    image: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85',
    description: 'Bantuan paket kebutuhan bahan pokok diantar langsung oleh relawan ke rumah-rumah keluarga dhuafa.',
    status: 'Aktif'
  },
  {
    id: 'ACT-002',
    title: 'Dukungan Pendidikan Santri Berprestasi',
    date: '09 Oktober 2026',
    location: 'Bogor, Jawa Barat',
    image: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85',
    description: 'Penyaluran beasiswa bulanan dan bantuan perlengkapan belajar bagi santri penghafal Al-Qur’an.',
    status: 'Aktif'
  },
  {
    id: 'ACT-003',
    title: 'Peresmian Sumur Bor Air Bersih',
    date: '03 Oktober 2026',
    location: 'Desa Sukamaju, Jawa Barat',
    image: 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=900&q=85',
    description: 'Uji alir air dan peresmian instalasi pompa listrik ramah lingkungan untuk warga masyarakat desa.',
    status: 'Aktif'
  }
]

export const articles = [
  {
    id: 'ART-001',
    title: 'Senyum Bahagia 42 Keluarga Dhuafa Penerima Paket Sembako di Cibinong',
    category: 'Kabar Penyaluran',
    author: 'Budi Santoso',
    date: '14 Okt 2026',
    status: 'Terbit',
    image: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85',
    summary: 'Relawan Kitasedekah bergerak menyusuri pemukiman padat untuk mengantarkan paket beras, minyak goreng, dan lauk siap saji.',
    content: 'Alhamdulillah, berkat kebaikan para donatur, sebanyak 42 paket sembako lengkap telah berhasil disalurkan langsung ke pintu rumah keluarga lansia dan janda dhuafa di RT 03 Cibinong. Program ini merupakan bagian dari ikhtiar bersama dalam pemenuhan nutrisi pangan bergizi.',
    views: 412
  },
  {
    id: 'ART-002',
    title: 'Kisah Inspiratif Santri Tahfidz Qur’an Peraih Beasiswa Penuh',
    category: 'Inspirasi',
    author: 'Budi Santoso',
    date: '11 Okt 2026',
    status: 'Terbit',
    image: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85',
    summary: 'Muhammad Rizki, santri yatim yang gigih menghafal Al-Qur’an kini dapat melanjutkan pendidikannya dengan tenang.',
    content: 'Dukungan para donatur melalui program Beasiswa Santri Penghafal Qur’an kini berbuah manis. Muhammad Rizki kini telah merampungkan hafalan juz 15 dan bertekad mengabdi menjadi pengajar Al-Qur’an di pelosok desa.',
    views: 628
  },
  {
    id: 'ART-003',
    title: 'Air Bersih Mengalir: Harapan Baru Warga Desa Sukamaju Setelah Musim Kemarau',
    category: 'Kabar Penyaluran',
    author: 'Budi Santoso',
    date: '05 Okt 2026',
    status: 'Terbit',
    image: 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=900&q=85',
    summary: 'Pengeboran sumur sedalam 40 meter tuntas dilaksanakan dan kini siap mengaliri 150 KK warga rawan kekeringan.',
    content: 'Keceriaan warga membuncah ketika air bersih pertama kali mengalir deras dari tandon komunal Desa Sukamaju. Sebelumnya warga harus menempuh jarak 3 kilometer untuk mendapatkan air bersih.',
    views: 295
  },
  {
    id: 'ART-004',
    title: 'Rencana Peluncuran Program Klinik Layanan Medis Keliling Dhuafa 2027',
    category: 'Pengumuman',
    author: 'Budi Santoso',
    date: '16 Okt 2026',
    status: 'Draft',
    image: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=900&q=85',
    summary: 'Persiapan armada mobil ambulans dan logistik obat-obatan guna menjangkau pengobatan gratis di desa terisolir.',
    content: 'Saat ini tim medis relawan sedang mempersiapkan standard operational procedure dan pengadaan alat kesehatan dasar untuk mobile clinic yayasan.',
    views: 0
  }
]

export const faqs = [
  {
    q: 'Bagaimana cara berdonasi di Kitasedekah.id?',
    a: 'Pilih kampanye sedekah yang ingin Anda bantu di katalog program, klik "Donasi Sekarang", masukkan nominal dan nama, lalu pilih metode pembayaran (QRIS, Virtual Account, atau E-Wallet). Anda akan langsung mendapatkan instruksi pembayaran resmi.'
  },
  {
    q: 'Apakah saya bisa berdonasi secara anonim?',
    a: 'Tentu saja. Anda cukup mencentang pilihan "Sembunyikan nama saya (Hamba Allah)" saat mengisi formulir sedekah.'
  },
  {
    q: 'Bagaimana transparansi penyaluran dana donasi?',
    a: 'Setiap penyaluran dana di lapangan kami dokumentasikan secara lengkap (foto kegiatan, rincian biaya, dan tanda terima penerima manfaat) dan dipublikasikan di menu Penyaluran & Laporan Keuangan.'
  },
  {
    q: 'Metode pembayaran apa saja yang didukung oleh Payment Gateway?',
    a: 'Kami mendukung QRIS Dinamis (GoPay, OVO, ShopeePay, Dana, LinkAja, BCA), serta Virtual Account Bank Mandiri, BCA, BRI, dan BNI melalui Payment Gateway Sandbox.'
  }
]

export const rupiah = (n) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(n || 0)
