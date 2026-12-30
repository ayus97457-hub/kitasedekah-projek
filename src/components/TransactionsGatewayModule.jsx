import React, { useState, useMemo, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Landmark, QrCode, CreditCard, Search, Filter, Download,
  CheckCircle2, XCircle, Clock3, AlertCircle, Eye, ShieldCheck,
  Zap, ArrowUpRight, RefreshCw, Send, Check, X, FileText, Plus, Pencil, Trash2,
  Clock, HeartHandshake, MessageSquare, Phone, ExternalLink, Share2, Smartphone
} from 'lucide-react'
import { rupiah, paymentChannels } from '../data'
import {
  donationApi,
  fonnteDirectApi,
  getFonnteToken,
  publicApi,
  setFonnteToken as persistFonnteToken,
  whatsappApi
} from '../services/api'
import {
  getMidtransConfig,
  isClientKeyCompatibleWithMode,
  syncMidtransPaymentStatus
} from '../services/midtrans'

const money = (n) => rupiah(n).replace(',00', '')

export default function TransactionsGatewayModule({
  donations,
  setDonations,
  onAddDonation,
  onVerifyDonation,
  onDonationSynced,
  programs = [],
  onShowToast
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState(
    tabParam === 'verification' ? 'verification' : tabParam === 'gateway' ? 'gateway' : 'history'
  )
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('Semua')
  const [channelFilter, setChannelFilter] = useState('Semua')
  const [selectedDonation, setSelectedDonation] = useState(null)
  const [selectedPendingId, setSelectedPendingId] = useState('')

  // Verification proof & reject modal states
  const [selectedProof, setSelectedProof] = useState(null)
  const [rejectModal, setRejectModal] = useState(null)
  const [rejectReason, setRejectReason] = useState('Bukti transfer tidak terbaca / tidak valid')

  // WhatsApp Notification Modal & Fonnte Gateway states
  const [waModalDonation, setWaModalDonation] = useState(null)
  const [waTemplateType, setWaTemplateType] = useState('receipt') // 'receipt' | 'reminder' | 'distribution'
  const [waCustomPhone, setWaCustomPhone] = useState('')
  const [waCustomMessage, setWaCustomMessage] = useState('')
  const [waSending, setWaSending] = useState(false)
  const [waMode, setWaMode] = useState('backend') // 'backend' | 'direct'
  const [fonnteToken, setFonnteToken] = useState(() => getFonnteToken())
  const [waDevice, setWaDevice] = useState(null)
  const [waDeviceLoading, setWaDeviceLoading] = useState(false)
  const [waDeviceError, setWaDeviceError] = useState('')
  const [waLogs, setWaLogs] = useState([])
  const [waLogFilterId, setWaLogFilterId] = useState('')
  const [waValidateState, setWaValidateState] = useState(null)
  const [channels, setChannels] = useState(paymentChannels)
  const [midtransCfg, setMidtransCfg] = useState(null)
  const [syncingMidtransId, setSyncingMidtransId] = useState('')

  // CRUD state
  const [showManualModal, setShowManualModal] = useState(false)
  const [editDonation, setEditDonation] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const [manualForm, setManualForm] = useState({
    donor: '',
    phone: '',
    program: programs[0]?.title || '',
    amount: '',
    method: 'Kas Tunai Langsung',
    status: 'Terverifikasi',
    notes: ''
  })

  const [editForm, setEditForm] = useState({
    id: '',
    donor: '',
    program: '',
    amount: '',
    status: '',
    method: '',
    notes: ''
  })
  const [webhookLogs, setWebhookLogs] = useState([
    {
      id: 'EVT-9021',
      event: 'payment.settled',
      ref: 'PGW-QRS-882319',
      channel: 'QRIS Dinamis',
      amount: 500000,
      time: '16 Okt 2026, 13:52',
      status: 200
    },
    {
      id: 'EVT-9020',
      event: 'payment.settled',
      ref: 'PGW-MND-771239',
      channel: 'Mandiri Virtual Account',
      amount: 100000,
      time: '16 Okt 2026, 12:40',
      status: 200
    },
    {
      id: 'EVT-9019',
      event: 'payment.expired',
      ref: 'PGW-GPY-661021',
      channel: 'GoPay / ShopeePay',
      amount: 150000,
      time: '15 Okt 2026, 19:14',
      status: 200
    }
  ])

  const fetchWaDevice = async (modeOverride = waMode) => {
    setWaDeviceLoading(true)
    setWaDeviceError('')
    try {
      if (modeOverride === 'direct') {
        const res = await fonnteDirectApi.device(fonnteToken)
        setWaDevice(res)
      } else {
        const res = await whatsappApi.device()
        setWaDevice(res.data || null)
      }
    } catch (error) {
      setWaDeviceError(error.message || 'Gagal memeriksa status perangkat Fonnte.')
    } finally {
      setWaDeviceLoading(false)
    }
  }

  const fetchWaLogs = async (donationIdFilter = waLogFilterId) => {
    try {
      const res = await whatsappApi.logs(donationIdFilter.trim())
      if (Array.isArray(res.data)) {
        setWaLogs(res.data)
      }
    } catch {
      // Abaikan jika backend belum aktif
    }
  }

  const handleFonnteTokenChange = (val) => {
    setFonnteToken(val)
    persistFonnteToken(val)
  }

  const handleValidateWaPhone = async () => {
    if (!waCustomPhone.trim()) {
      onShowToast?.('Validasi Gagal', 'Masukkan nomor WhatsApp yang akan divalidasi.')
      return
    }
    setWaValidateState({ loading: true, valid: null, message: 'Memeriksa nomor di Fonnte...' })
    try {
      const res = await fonnteDirectApi.validate(fonnteToken, {
        target: waCustomPhone.trim(),
        countryCode: '62'
      })
      const registered = Array.isArray(res.registered) && res.registered.length > 0
      setWaValidateState({
        loading: false,
        valid: registered,
        message: registered
          ? `Nomor ${waCustomPhone} terdaftar aktif di WhatsApp.`
          : `Nomor ${waCustomPhone} tidak terdaftar di WhatsApp.`
      })
    } catch (error) {
      setWaValidateState({
        loading: false,
        valid: false,
        message: error.message || 'Gagal memvalidasi nomor via Fonnte.'
      })
    }
  }

  useEffect(() => {
    donationApi.webhookLogs()
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setWebhookLogs(
            res.data.map((log) => ({
              id: log.id,
              event: log.eventName,
              ref: log.gatewayRef,
              channel: log.paymentMethod,
              amount: log.amount,
              time: new Date(log.receivedAt).toLocaleString('id-ID'),
              status: log.httpStatusCode
            }))
          )
        }
      })
      .catch(() => {})

    publicApi.paymentChannels()
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setChannels(res.data)
        }
      })
      .catch(() => {})

    getMidtransConfig()
      .then((cfg) => {
        if (cfg) setMidtransCfg(cfg)
      })
      .catch(() => {})

    fetchWaDevice()
    fetchWaLogs()
  }, [])

  // Filtered transactions
  const filteredDonations = useMemo(() => {
    return donations.filter((d) => {
      const matchStatus = statusFilter === 'Semua' || d.status === statusFilter
      const matchChannel = channelFilter === 'Semua' || d.method === channelFilter
      const text = `${d.id} ${d.donor} ${d.program} ${d.method} ${d.gatewayRef || ''}`.toLowerCase()
      const matchQuery = text.includes(query.toLowerCase())
      return matchStatus && matchChannel && matchQuery
    })
  }, [donations, query, statusFilter, channelFilter])

  // Stats
  const stats = useMemo(() => {
    const totalCount = donations.length
    const pendingCount = donations.filter((d) => d.status === 'Menunggu').length
    const verifiedCount = donations.filter((d) => d.status === 'Terverifikasi').length
    const verifiedSum = donations
      .filter((d) => d.status === 'Terverifikasi')
      .reduce((s, d) => s + (d.amount || 0), 0)

    return {
      totalCount,
      pendingCount,
      verifiedCount,
      verifiedSum
    }
  }, [donations])

  const pendingDonations = useMemo(() => {
    return donations.filter((d) => d.status === 'Menunggu')
  }, [donations])

  const filteredPending = useMemo(() => {
    return pendingDonations.filter((d) => {
      const text = `${d.id} ${d.donor} ${d.program} ${d.method} ${d.gatewayRef || ''}`.toLowerCase()
      return text.includes(query.toLowerCase())
    })
  }, [pendingDonations, query])

  const handleApprove = async (donation) => {
    await onVerifyDonation(donation.id, 'Terverifikasi')
    if (selectedProof?.id === donation.id) setSelectedProof(null)
  }

  const handleConfirmReject = async () => {
    if (!rejectModal) return
    await onVerifyDonation(rejectModal.id, 'Ditolak', { rejectionReason: rejectReason })
    if (selectedProof?.id === rejectModal.id) setSelectedProof(null)
    setRejectModal(null)
  }

  // ── WhatsApp Notification Helpers ──
  const generateWaMessage = (donation, templateType) => {
    if (!donation) return ''
    const org = "Komunitas KitaSedekah.id (Yayasan Ponpes Motivator Qur'an Ciampea Kab. Bogor)"
    const nominal = money(donation.amount)
    const donorName = donation.donor || 'Bpk/Ibu Donatur'

    if (templateType === 'receipt') {
      return `Assalamu'alaikum Warahmatullahi Wabarakatuh, Bpk/Ibu *${donorName}*.\n\nAlhamdulillah, dana sedekah Anda sebesar *${nominal}* untuk program:\n👉 *${donation.program}*\ntelah *terverifikasi sah* dan diterima oleh ${org}.\n\nJazakumullah khairan katsiran. Semoga Allah SWT melipatgandakan pahala kebaikan, menyucikan harta, dan melimpahkan keberkahan bagi Anda sekeluarga. Aamiin.\n\n📄 Unduh Tanda Terima Digital Resmi:\nhttps://kitasedekah.id/nota/${donation.id}\n\nSalam Takzim,\nPengurus KitaSedekah.id Ciampea`
    }

    if (templateType === 'reminder') {
      return `Assalamu'alaikum Warahmatullahi Wabarakatuh, Bpk/Ibu *${donorName}*.\n\nPengingat niat baik sedekah Anda sebesar *${nominal}* untuk program:\n👉 *${donation.program}*\nMetode: *${donation.method}*\n\nBatas waktu transaksi akan segera berakhir. Silakan selesaikan pembayaran pada tautan berikut:\nhttps://kitasedekah.id/bayar/${donation.id}\n\nTerima kasih telah membersamai dakwah Al-Qur'an dan santri tahfidz di Ciampea.`
    }

    return `Assalamu'alaikum Warahmatullahi Wabarakatuh, Bpk/Ibu *${donorName}*.\n\n📢 *Kabar Kebaikan Penyaluran Sedekah*\nAlhamdulillah amanah sedekah Anda pada program *${donation.program}* telah direalisasikan untuk santri tahfidz dan masyarakat dhuafa di wilayah Ciampea, Kab. Bogor.\n\nDokumentasi kegiatan dan Berita Acara Serah Terima (BAST) resmi berstempel yayasan dapat dilihat di:\nhttps://kitasedekah.id/laporan\n\nTerima kasih atas kebaikan yang terus mengalir.`
  }

  const handleOpenWaModal = (donation, defaultType = null) => {
    const type = defaultType || (donation.status === 'Menunggu' ? 'reminder' : 'receipt')
    setWaModalDonation(donation)
    setWaTemplateType(type)
    const phone = donation.phone || donation.contact || '0812-3456-7890'
    setWaCustomPhone(phone)
    setWaCustomMessage(generateWaMessage(donation, type))
    setWaValidateState(null)
    if (!waDevice) {
      fetchWaDevice()
    }
  }

  const handleChangeWaTemplate = (type) => {
    setWaTemplateType(type)
    if (waModalDonation) {
      setWaCustomMessage(generateWaMessage(waModalDonation, type))
    }
  }

  const handleSendDirectWa = () => {
    if (!waModalDonation) return
    const cleanPhone = waCustomPhone.replace(/[^0-9]/g, '')
    const formatted = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone
    window.open(`https://wa.me/${formatted}?text=${encodeURIComponent(waCustomMessage)}`, '_blank')
    if (onShowToast) {
      onShowToast('Membuka WhatsApp', `Membuka obrolan WhatsApp untuk ${waModalDonation.donor}.`)
    }
  }

  const handleSendGatewayWa = async () => {
    if (!waModalDonation) return
    setWaSending(true)
    try {
      const targetId = waModalDonation.id
      const targetPhone = waCustomPhone.trim()
      const targetName = waModalDonation.donor

      if (waMode === 'direct') {
        await fonnteDirectApi.send(fonnteToken, {
          target: targetPhone,
          message: waCustomMessage,
          countryCode: '62'
        })
      } else {
        await whatsappApi.send({
          donationId: targetId,
          phone: targetPhone,
          templateType: waTemplateType,
          message: waCustomMessage
        })
        await fetchWaLogs()
      }

      if (setDonations) {
        setDonations((prev) =>
          prev.map((d) => (d.id === targetId ? { ...d, waNotified: true, phone: targetPhone } : d))
        )
      }
      setWaModalDonation(null)
      if (onShowToast) {
        onShowToast(
          'WhatsApp Terkirim',
          `Pesan resmi berhasil dikirimkan ke nomor ${targetPhone} (${targetName}) via ${
            waMode === 'direct' ? 'Direct Fonnte API (api.fonnte.com)' : 'Backend Fonnte API'
          }.`
        )
      }
    } catch (error) {
      if (onShowToast) {
        onShowToast('Gagal Kirim WA', error.message || 'Gagal mengirim pesan WhatsApp.')
      }
    } finally {
      setWaSending(false)
    }
  }

  const handleSyncMidtransAdmin = async (donationId) => {
    if (!donationId) return
    setSyncingMidtransId(donationId)
    try {
      const updated = await syncMidtransPaymentStatus(donationId)
      if (updated) {
        await onDonationSynced?.(updated)
        onShowToast?.(
          'Status Midtrans Disinkronkan',
          `Transaksi ${donationId} saat ini berstatus ${updated.status} (${updated.gatewayStatus}).`
        )
      }
    } catch (error) {
      onShowToast?.(
        'Cek Status Midtrans',
        error.message || `Transaksi ${donationId} belum dibayar atau tidak ditemukan di Midtrans.`
      )
    } finally {
      setSyncingMidtransId('')
    }
  }

  // Trigger simulated payment gateway webhook (Instant Settlement)
  const handleTriggerWebhook = async () => {
    const targetId = selectedPendingId || (pendingDonations[0] ? pendingDonations[0].id : null)
    if (!targetId) {
      onShowToast('Peringatan', 'Tidak ada transaksi pending yang dapat disimulasikan pembayarannya.')
      return
    }

    const targetDonation = donations.find((d) => d.id === targetId)
    if (!targetDonation) return

    await onVerifyDonation(targetId, 'Terverifikasi', { isPublicSimulate: true })

    donationApi.webhookLogs()
      .then((res) => {
        if (Array.isArray(res.data)) {
          setWebhookLogs(
            res.data.map((log) => ({
              id: log.id,
              event: log.eventName,
              ref: log.gatewayRef,
              channel: log.paymentMethod,
              amount: log.amount,
              time: new Date(log.receivedAt).toLocaleString('id-ID'),
              status: log.httpStatusCode
            }))
          )
        }
      })
      .catch(() => {})

    onShowToast(
      'Payment Gateway Auto-Settlement',
      `Webhook sukses! Transaksi ${targetId} sebesar ${money(
        targetDonation.amount
      )} otomatis Terverifikasi.`
    )
  }

  const handleExportCSV = () => {
    onShowToast('Ekspor Transaksi', 'Data mutasi donasi format CSV siap diunduh (Simulasi).')
  }

  const handleOpenManual = () => {
    setManualForm({
      donor: '',
      phone: '',
      program: programs[0]?.title || '',
      amount: '',
      method: 'Kas Tunai Langsung',
      status: 'Terverifikasi',
      notes: ''
    })
    setShowManualModal(true)
  }

  const handleSaveManual = async (e) => {
    e.preventDefault()
    if (!manualForm.donor.trim() || !manualForm.amount || !manualForm.program) {
      onShowToast('Validasi Gagal', 'Harap isi nama donatur, program tujuan, dan nominal donasi.')
      return
    }

    const matchedProgram = programs.find(
      (p) => p.id === manualForm.program || p.title === manualForm.program
    )
    const payload = {
      donor: manualForm.donor.trim(),
      donorName: manualForm.donor.trim(),
      program: manualForm.program,
      programId: matchedProgram?.id || programs[0]?.id,
      amount: Number(manualForm.amount),
      method: manualForm.method,
      channel: null,
      status: manualForm.status,
      notes: manualForm.notes.trim() || 'Penerimaan donasi langsung/offline'
    }

    if (onAddDonation) {
      const created = await onAddDonation(payload)
      if (!created) return
    }
    setShowManualModal(false)
    onShowToast('Transaksi Disimpan', `Donasi ${money(payload.amount)} dari ${payload.donor} berhasil dicatat.`)
  }

  const handleOpenEdit = (donation) => {
    setEditForm({
      id: donation.id,
      donor: donation.donor,
      program: donation.program,
      amount: donation.amount,
      status: donation.status,
      method: donation.method,
      notes: donation.notes || ''
    })
    setEditDonation(donation)
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    if (!editForm.donor.trim() || !editForm.amount) {
      onShowToast('Validasi Gagal', 'Harap isi nama donatur dan nominal.')
      return
    }

    try {
      const res = await donationApi.update(editForm.id, {
        donorName: editForm.donor.trim(),
        amount: Number(editForm.amount),
        method: editForm.method,
        notes: editForm.notes
      })
      const updated = res.data
      if (setDonations) {
        setDonations((prev) =>
          prev.map((d) => (d.id === editForm.id ? updated : d))
        )
      }
      if (selectedDonation?.id === editForm.id) {
        setSelectedDonation(updated)
      }
      setEditDonation(null)
      onShowToast('Transaksi Diperbarui', `Data transaksi ${editForm.id} berhasil diperbarui.`)
    } catch (error) {
      onShowToast('Gagal Memperbarui', error.message || 'Gagal memperbarui transaksi.')
    }
  }

  const handleDeleteDonation = async () => {
    if (!deleteTarget) return
    try {
      await donationApi.remove(deleteTarget.id)
      if (setDonations) {
        setDonations((prev) => prev.filter((d) => d.id !== deleteTarget.id))
      }
      if (selectedDonation?.id === deleteTarget.id) setSelectedDonation(null)
      onShowToast('Transaksi Dihapus', `Transaksi ${deleteTarget.id} berhasil dihapus dari data.`)
      setDeleteTarget(null)
    } catch (error) {
      onShowToast('Gagal Menghapus', error.message || 'Gagal menghapus transaksi.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-forest">
            <Landmark size={14} /> Modul 3 · Manajemen Finansial
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Transaksi &amp; Payment Gateway
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Pantau arus transaksi donasi masuk, saluran payment gateway resmi (QRIS, VA Bank), dan verifikasi transfer manual donatur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenManual}
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-emerald-900/15 hover:bg-forest/90"
          >
            <Plus size={15} />
            <span>Catat Donasi Manual</span>
          </button>

          {/* Tab switch */}
          <div className="flex items-center rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('history')
                setSearchParams({ tab: 'history' })
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === 'history'
                  ? 'bg-white text-forest shadow-sm'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              Semua Transaksi
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('verification')
                setSearchParams({ tab: 'verification' })
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === 'verification'
                  ? 'bg-white text-forest shadow-sm'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              <Clock size={13} className="text-amber-500" />
              <span>Perlu Verifikasi</span>
              {stats.pendingCount > 0 && (
                <span className="grid h-4 min-w-[16px] place-items-center rounded-full bg-amber-500 px-1 text-[9px] font-black text-white">
                  {stats.pendingCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('gateway')
                setSearchParams({ tab: 'gateway' })
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === 'gateway'
                  ? 'bg-white text-forest shadow-sm'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              <Zap size={13} className="text-purple-600" />
              <span>Gateway Sandbox</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-muted">Total Donasi Masuk</p>
          <p className="mt-1.5 text-xl font-extrabold text-forest">{money(stats.verifiedSum)}</p>
          <p className="mt-1 text-[11px] text-emerald-600 font-semibold">{stats.verifiedCount} Transaksi Sukses</p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50/40 p-4 shadow-soft">
          <p className="text-xs font-medium text-amber-800">Menunggu Pembayaran</p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-700">{stats.pendingCount}</p>
          <p className="mt-1 text-[11px] text-amber-800">Perlu auto-settle / verifikasi</p>
        </div>
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-muted">Total Transaksi</p>
          <p className="mt-1.5 text-2xl font-extrabold text-ink">{stats.totalCount}</p>
          <p className="mt-1 text-[11px] text-muted">Seluruh status donasi</p>
        </div>
        <div className="rounded-2xl border border-purple-100 bg-purple-50/40 p-4 shadow-soft">
          <p className="text-xs font-medium text-purple-800">Payment Gateway</p>
          <p className="mt-1.5 text-lg font-extrabold text-purple-900">Sandbox Active</p>
          <p className="mt-1 text-[11px] text-purple-700">QRIS, VA Bank & E-Wallet</p>
        </div>
      </div>

      {activeTab === 'history' ? (
        /* TAB 1: RIWAYAT TRANSAKSI */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari ID transaksi, nama donatur, program, atau nomor gateway..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3 text-xs outline-none focus:border-forest focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-forest"
              >
                <option value="Semua">Semua Status</option>
                <option value="Menunggu">Menunggu</option>
                <option value="Terverifikasi">Terverifikasi</option>
                <option value="Ditolak">Ditolak</option>
              </select>

              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-forest"
              >
                <option value="Semua">Semua Saluran</option>
                <option value="QRIS Dinamis">QRIS Dinamis</option>
                <option value="BCA Virtual Account">BCA Virtual Account</option>
                <option value="Mandiri Virtual Account">Mandiri Virtual Account</option>
                <option value="GoPay / ShopeePay">GoPay / ShopeePay</option>
              </select>

              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Download size={14} /> Ekspor
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-soft">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-slate-50/70 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-bold">ID & Waktu</th>
                    <th className="px-4 py-3 font-bold">Donatur</th>
                    <th className="px-4 py-3 font-bold">Program Donasi</th>
                    <th className="px-4 py-3 font-bold">Nominal Sedekah</th>
                    <th className="px-4 py-3 font-bold">Metode / Gateway</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-ink">
                  {filteredDonations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-muted">
                        Tidak ada catatan transaksi yang sesuai.
                      </td>
                    </tr>
                  ) : (
                    filteredDonations.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/60 transition">
                        <td className="px-5 py-3.5">
                          <p className="font-extrabold text-ink">{d.id}</p>
                          <p className="text-[11px] text-muted">{d.date}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-slate-900">{d.donor}</p>
                            {d.waNotified && (
                              <span
                                className="inline-flex items-center gap-0.5 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800"
                                title="Notifikasi WhatsApp Resmi Terkirim"
                              >
                                <Check size={10} className="text-emerald-700" /> WA
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 font-mono">{d.phone || d.contact || '08xx-xxxx-xxxx'}</p>
                          {d.notes && <p className="text-[11px] text-muted italic line-clamp-1">"{d.notes}"</p>}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800 line-clamp-1">{d.program}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-extrabold text-forest">{money(d.amount)}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-700">{d.method}</p>
                          <p className="text-[10px] text-slate-400">{d.gatewayRef || 'PGW-SANDBOX'}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              d.status === 'Terverifikasi'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : d.status === 'Menunggu'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                d.status === 'Terverifikasi'
                                  ? 'bg-emerald-500'
                                  : d.status === 'Menunggu'
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                            />
                            {d.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedDonation(d)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-forest hover:text-forest"
                              title="Detail Gateway & Bukti"
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenWaModal(d)}
                              className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-1.5 text-forest hover:bg-emerald-100 transition"
                              title="Kirim Notifikasi WhatsApp Resmi"
                            >
                              <MessageSquare size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(d)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-emerald-500 hover:text-forest"
                              title="Edit Transaksi"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(d)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-rose-400 hover:text-rose-600"
                              title="Hapus Transaksi"
                            >
                              <Trash2 size={14} />
                            </button>
                            {d.status === 'Menunggu' && (
                              <button
                                type="button"
                                onClick={() => setSelectedProof(d)}
                                className="rounded-lg bg-amber-50 border border-amber-200 p-1.5 text-amber-700 hover:bg-amber-100"
                                title="Periksa Bukti & Otorisasi"
                              >
                                <ShieldCheck size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : activeTab === 'verification' ? (
        /* TAB 2: PERLU VERIFIKASI (ANTREAN BUKTI TRANSFER) */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari ID transaksi, nama donatur, atau program donasi..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3 text-xs outline-none focus:border-forest focus:bg-white"
              />
            </div>
            <div className="text-xs text-slate-600 font-medium">
              Menampilkan <span className="font-bold text-ink">{filteredPending.length}</span> transaksi menunggu verifikasi
            </div>
          </div>

          <div className="space-y-3.5">
            {filteredPending.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center text-muted">
                <CheckCircle2 size={36} className="mx-auto mb-2 text-emerald-400" />
                <p className="font-bold text-ink">Semua transaksi donasi sudah terverifikasi!</p>
                <p className="mt-1 text-xs text-muted">Tidak ada antrean transfer yang menunggu verifikasi saat ini.</p>
              </div>
            ) : (
              filteredPending.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft transition hover:border-slate-300 md:flex-row md:items-center"
                >
                  {/* Left Column: ID & Donor Info */}
                  <div className="flex items-start gap-4">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
                      <Clock size={22} />
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-black text-ink">{d.id}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs text-muted">{d.date}</span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                          {d.status}
                        </span>
                      </div>

                      <h3 className="mt-1 text-base font-extrabold text-ink">{d.donor}</h3>
                      <p className="font-mono text-[10px] text-slate-400">{d.phone || d.contact || '08xx-xxxx-xxxx'}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        Untuk Program: <span className="font-semibold text-slate-800">{d.program}</span>
                      </p>
                      {d.notes && (
                        <p className="mt-1 text-xs italic text-slate-500">
                          Doa/Pesan: "{d.notes}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Middle Column: Payment Details */}
                  <div className="flex flex-col rounded-xl bg-slate-50 p-3 text-xs md:min-w-[200px]">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Nominal Sedekah
                    </span>
                    <span className="text-lg font-extrabold text-forest">{money(d.amount)}</span>
                    <span className="mt-0.5 font-medium text-slate-600">{d.method}</span>
                    <span className="font-mono text-[10px] text-muted">{d.gatewayRef || 'Manual Transfer'}</span>
                  </div>

                  {/* Right Column: Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenWaModal(d, 'reminder')}
                      className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-forest hover:bg-emerald-100 transition"
                      title="Kirim Notifikasi WhatsApp"
                    >
                      <MessageSquare size={14} />
                      <span>Chat WA</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSyncMidtransAdmin(d.id)}
                      disabled={syncingMidtransId === d.id}
                      className="flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100 transition disabled:opacity-50"
                      title="Sinkronkan status langsung dari Midtrans Core API v2"
                    >
                      <RefreshCw size={14} className={syncingMidtransId === d.id ? 'animate-spin' : ''} />
                      <span>{syncingMidtransId === d.id ? 'Cek...' : 'Cek Midtrans'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedProof(d)}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye size={14} />
                      <span>Bukti Transfer</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRejectModal(d)}
                      className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100 transition"
                    >
                      <XCircle size={14} />
                      <span>Tolak</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApprove(d)}
                      className="flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white shadow-md shadow-emerald-900/15 hover:bg-forest/90 transition"
                    >
                      <CheckCircle2 size={14} />
                      <span>Setujui Transaksi</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        /* TAB 3: GATEWAY SANDBOX & SIMULATOR */
        <div className="space-y-6">
          {/* Simulator Action Widget */}
          <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/70 via-white to-amber-50/40 p-5 shadow-soft">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  <Zap size={13} className="text-amber-600" /> Payment Gateway Webhook Simulator
                </span>
                <h3 className="mt-1.5 text-lg font-extrabold text-ink">
                  Simulasikan Pembayaran Berhasil (Auto-Settlement)
                </h3>
                <p className="mt-0.5 text-xs text-muted max-w-2xl">
                  Uji coba skenario saat donatur berhasil mentransfer via QRIS atau Virtual Account. Sistem akan menerima webhook simulasi dan langsung mengubah status transaksi menjadi <strong>Terverifikasi</strong>, menambah saldo program, dan mencatat mutasi.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <select
                  value={selectedPendingId}
                  onChange={(e) => setSelectedPendingId(e.target.value)}
                  className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-amber-500"
                >
                  <option value="">-- Pilih Transaksi Menunggu ({pendingDonations.length}) --</option>
                  {pendingDonations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} · {p.donor} ({money(p.amount)})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleTriggerWebhook}
                  disabled={pendingDonations.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-amber-900/10 hover:bg-amber-700 disabled:opacity-50"
                >
                  <Zap size={15} />
                  <span>Kirim Webhook Sukses</span>
                </button>
              </div>
            </div>
          </div>

          {/* Connected Gateway Channels & Midtrans Config */}
          <div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-ink">Saluran Pembayaran Gateway Terhubung</h3>
                <p className="text-xs text-muted">Konfigurasi saluran pembayaran yang aktif pada sistem Kitasedekah.id:</p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-1.5 text-[11px]">
                <ShieldCheck size={14} className="text-sky-600" />
                <span className="font-bold text-sky-900">
                  Midtrans {midtransCfg?.mode === 'production' ? 'Production' : 'Sandbox'}
                </span>
                <span className="text-slate-400">·</span>
                <span className="font-semibold text-sky-700">
                  {midtransCfg?.configured
                    ? isClientKeyCompatibleWithMode(midtransCfg.clientKey, midtransCfg.mode)
                      ? 'Snap.js Popup Siap'
                      : 'Hosted Redirect Siap'
                    : 'Mode Konfigurasi Lokal'}
                </span>
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {channels.map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-ink">{ch.name}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> {ch.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{ch.type}</p>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-muted">
                    <span>Biaya Transaksi: <strong className="text-forest">{ch.fee}</strong></span>
                    <span className="text-[10px] text-slate-400">{ch.settlement}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Webhook Log History */}
          <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-ink">Log Webhook Masuk (HTTP 200 OK)</h3>
                <p className="text-xs text-muted">Riwayat payload notifikasi pembayaran yang diterima dari payment gateway.</p>
              </div>
              <span className="text-xs font-semibold text-muted">Simulasi Sandbox</span>
            </div>

            <div className="mt-3 divide-y divide-slate-100 text-xs">
              {webhookLogs.map((log) => (
                <div key={log.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-forest">{log.event}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                        {log.ref}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Saluran: <strong>{log.channel}</strong> · Nominal: {money(log.amount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-muted">{log.time}</span>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                      HTTP {log.status} OK
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Fonnte WhatsApp Gateway Status & Logs */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-soft">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-50 text-forest">
                    <Smartphone size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-ink">Status Perangkat Fonnte</h3>
                    <p className="text-[11px] text-muted">
                      {waMode === 'direct' ? 'POST api.fonnte.com/device' : 'GET /whatsapp/device'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fetchWaDevice()}
                  disabled={waDeviceLoading}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw size={12} className={waDeviceLoading ? 'animate-spin' : ''} />
                  <span>Cek</span>
                </button>
              </div>

              {/* Mode Switch: Backend vs Direct Fonnte */}
              <div className="mt-3 space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setWaMode('backend')
                      fetchWaDevice('backend')
                    }}
                    className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                      waMode === 'backend'
                        ? 'bg-white text-forest shadow-xs'
                        : 'text-slate-600 hover:text-ink'
                    }`}
                  >
                    Via Backend API
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWaMode('direct')
                      if (fonnteToken) fetchWaDevice('direct')
                      else setWaDevice(null)
                    }}
                    className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                      waMode === 'direct'
                        ? 'bg-white text-forest shadow-xs'
                        : 'text-slate-600 hover:text-ink'
                    }`}
                  >
                    Direct Fonnte API
                  </button>
                </div>

                {waMode === 'direct' && (
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      Device Token Fonnte (disimpan di sesi browser):
                    </label>
                    <input
                      type="password"
                      value={fonnteToken}
                      onChange={(e) => handleFonnteTokenChange(e.target.value)}
                      placeholder="Tempel token device Fonnte..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-mono outline-none focus:border-forest focus:bg-white"
                    />
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-2.5 text-xs">
                {waDeviceError ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-800">
                    <p className="font-bold">Status Fonnte Belum Tersedia</p>
                    <p className="mt-0.5">{waDeviceError}</p>
                  </div>
                ) : waDevice ? (
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-muted">Status Koneksi:</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        {String(waDevice.deviceStatus || waDevice.status || (waDevice.connected ? 'connect' : 'aktif'))}
                      </span>
                    </div>
                    {(waDevice.device || waDevice.phone || waDevice.sender) && (
                      <div className="flex items-center justify-between">
                        <span className="text-muted">Nomor Perangkat:</span>
                        <span className="font-mono font-bold text-ink">
                          {waDevice.device || waDevice.phone || waDevice.sender}
                        </span>
                      </div>
                    )}
                    {waDevice.name && (
                      <div className="flex items-center justify-between">
                        <span className="text-muted">Nama Device:</span>
                        <span className="font-semibold text-ink">{waDevice.name}</span>
                      </div>
                    )}
                    {(waDevice.quota !== undefined && waDevice.quota !== null) && (
                      <div className="flex items-center justify-between">
                        <span className="text-muted">Sisa Kuota Pesan:</span>
                        <span className="font-bold text-forest">{waDevice.quota}</span>
                      </div>
                    )}
                    {(waDevice.messages !== undefined || waDevice.message) && (
                      <p className="pt-1 text-[11px] text-muted border-t border-emerald-100">
                        {waDevice.message || `Total pesan tercatat: ${waDevice.messages}`}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-muted">
                    {waDeviceLoading ? 'Memeriksa perangkat Fonnte...' : 'Klik "Cek" untuk mengambil status perangkat Fonnte dari backend.'}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-2 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-soft">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-ink">Riwayat Notifikasi WhatsApp (Fonnte)</h3>
                  <p className="text-xs text-muted">Log pengiriman tanda terima, doa, dan pengingat donatur (GET /whatsapp/logs).</p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={waLogFilterId}
                    onChange={(e) => setWaLogFilterId(e.target.value)}
                    placeholder="Filter ID (KS-24080)..."
                    className="w-36 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-mono outline-none focus:border-forest focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => fetchWaLogs(waLogFilterId)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw size={12} />
                    <span>Segarkan ({waLogs.length})</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 divide-y divide-slate-100 text-xs max-h-72 overflow-y-auto">
                {waLogs.length === 0 ? (
                  <p className="py-6 text-center text-muted">
                    Belum ada riwayat notifikasi WhatsApp dari server. Klik ikon pesan pada tabel transaksi untuk mengirim via Fonnte.
                  </p>
                ) : (
                  waLogs.map((log, idx) => {
                    const donationId = log.donationId || log.donation_id || '-'
                    const phone = log.recipientPhone || log.recipient_phone || '-'
                    const tpl = log.templateType || log.template_type || 'receipt'
                    const status = log.deliveryStatus || log.delivery_status || 'Sent'
                    const provider = log.gatewayProvider || log.gateway_provider || 'Fonnte API'
                    const body = log.messageBody || log.message_body || ''
                    const sentAt = log.sentAt || log.sent_at
                    return (
                      <div key={log.id || idx} className="py-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-forest">{donationId}</span>
                            <span className="font-mono text-[11px] text-slate-700">{phone}</span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {tpl}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {sentAt && (
                              <span className="text-[10px] text-muted">
                                {new Date(sentAt).toLocaleString('id-ID')}
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                status === 'Sent'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : status === 'Failed'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {status} · {provider}
                            </span>
                          </div>
                        </div>
                        {body && (
                          <p className="text-[11px] text-muted line-clamp-2 italic">{body}</p>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Detail Modal */}
      {selectedDonation && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm"
          onClick={() => setSelectedDonation(null)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-forest">
                  Rincian Transaksi Donasi
                </span>
                <h3 className="text-lg font-extrabold text-ink">{selectedDonation.id}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDonation(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs">
              <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100 space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted">Nama Donatur</span>
                  <span className="font-bold text-ink">{selectedDonation.donor}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Program Tujuan</span>
                  <span className="font-semibold text-slate-800 text-right max-w-[250px]">
                    {selectedDonation.program}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Nominal Sedekah</span>
                  <span className="font-extrabold text-forest text-sm">
                    {money(selectedDonation.amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Saluran Pembayaran</span>
                  <span className="font-bold text-slate-700">{selectedDonation.method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Gateway Reference ID</span>
                  <span className="font-mono text-slate-600">{selectedDonation.gatewayRef || 'PGW-DEMO'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Waktu Transaksi</span>
                  <span className="text-slate-600">{selectedDonation.date}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200/70">
                  <span className="text-muted">Status Transaksi</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold text-[11px] ${
                      selectedDonation.status === 'Terverifikasi'
                        ? 'bg-emerald-100 text-emerald-800'
                        : selectedDonation.status === 'Menunggu'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {selectedDonation.status}
                  </span>
                </div>
              </div>

              {selectedDonation.notes && (
                <div className="rounded-xl border border-slate-100 p-3 bg-white">
                  <p className="text-[11px] font-bold text-slate-500">Doa / Pesan Donatur:</p>
                  <p className="mt-1 text-slate-700 italic">"{selectedDonation.notes}"</p>
                </div>
              )}

              {/* Action buttons inside modal */}
              {selectedDonation.status === 'Menunggu' && (
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onVerifyDonation(selectedDonation.id, 'Terverifikasi')
                      setSelectedDonation(null)
                    }}
                    className="flex-1 rounded-xl bg-forest py-2.5 font-bold text-white shadow-md hover:bg-forest/90"
                  >
                    Setujui Pembayaran
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onVerifyDonation(selectedDonation.id, 'Ditolak')
                      setSelectedDonation(null)
                    }}
                    className="flex-1 rounded-xl border border-rose-200 bg-rose-50 py-2.5 font-bold text-rose-700 hover:bg-rose-100"
                  >
                    Tolak Transaksi
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Catat Donasi Manual / Offline ── */}
      {showManualModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setShowManualModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-ink">Catat Donasi Manual / Offline</h3>
                <p className="text-xs text-muted">
                  Pencatatan sedekah langsung ke kantor atau transfer rekening bank manual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveManual} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-ink">Nama Donatur / Mustahiq</label>
                <input
                  type="text"
                  required
                  value={manualForm.donor}
                  onChange={(e) => setManualForm({ ...manualForm, donor: e.target.value })}
                  placeholder="Misal: Bapak H. Hendra / Hamba Allah"
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Program Donasi Dituju</label>
                  <select
                    value={manualForm.program}
                    onChange={(e) => setManualForm({ ...manualForm, program: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest bg-white"
                  >
                    {programs.map((p) => (
                      <option key={p.id} value={p.title}>{p.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-ink">Nominal Sedekah (Rp)</label>
                  <input
                    type="number"
                    required
                    min="10000"
                    step="10000"
                    value={manualForm.amount}
                    onChange={(e) => setManualForm({ ...manualForm, amount: e.target.value })}
                    placeholder="Contoh: 500000"
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Metode Pembayaran</label>
                  <select
                    value={manualForm.method}
                    onChange={(e) => setManualForm({ ...manualForm, method: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest bg-white"
                  >
                    <option value="Kas Tunai Langsung">Kas Tunai Langsung</option>
                    <option value="BCA Virtual Account">BCA Virtual Account</option>
                    <option value="Mandiri Virtual Account">Mandiri Virtual Account</option>
                    <option value="BRI Virtual Account">BRI Virtual Account</option>
                    <option value="QRIS Dinamis">QRIS Dinamis</option>
                    <option value="Transfer Manual Rekening">Transfer Manual Rekening</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-ink">Status Verifikasi Awal</label>
                  <select
                    value={manualForm.status}
                    onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest bg-white"
                  >
                    <option value="Terverifikasi">Langsung Terverifikasi (Diterima)</option>
                    <option value="Menunggu">Menunggu Konfirmasi Bukti</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-ink">Pesan / Doa dari Donatur</label>
                <textarea
                  rows={2}
                  value={manualForm.notes}
                  onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
                  placeholder="Doa untuk orang tua, sedekah subuh, hajat..."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-forest px-5 py-2 font-bold text-white shadow-md hover:bg-forest/90"
                >
                  Simpan Transaksi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Edit Transaksi ── */}
      {editDonation && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setEditDonation(null)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-ink">Edit Transaksi {editDonation.id}</h3>
                <p className="text-xs text-muted">Perbarui data donatur, nominal, atau status verifikasi.</p>
              </div>
              <button
                type="button"
                onClick={() => setEditDonation(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-ink">Nama Donatur</label>
                <input
                  type="text"
                  required
                  value={editForm.donor}
                  onChange={(e) => setEditForm({ ...editForm, donor: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Program Donasi</label>
                  <select
                    value={editForm.program}
                    onChange={(e) => setEditForm({ ...editForm, program: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest bg-white"
                  >
                    {programs.map((p) => (
                      <option key={p.id} value={p.title}>{p.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-ink">Nominal Sedekah (Rp)</label>
                  <input
                    type="number"
                    required
                    min="10000"
                    step="5000"
                    value={editForm.amount}
                    onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-ink">Status Transaksi</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest bg-white"
                  >
                    <option value="Terverifikasi">Terverifikasi</option>
                    <option value="Menunggu">Menunggu</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-ink">Metode Pembayaran</label>
                  <input
                    type="text"
                    value={editForm.method}
                    onChange={(e) => setEditForm({ ...editForm, method: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-ink">Catatan / Doa Donatur</label>
                <textarea
                  rows={2}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 outline-none focus:border-forest resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditDonation(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-forest px-5 py-2 font-bold text-white shadow-md hover:bg-forest/90"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Konfirmasi Hapus Transaksi ── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-rose-50">
              <Trash2 size={22} className="text-rose-500" />
            </div>
            <h3 className="text-base font-black text-ink">Hapus Transaksi Ini?</h3>
            <p className="mt-1 text-xs text-muted">
              Transaksi <span className="font-bold text-ink">{deleteTarget.id}</span> ({money(deleteTarget.amount)}) atas nama <span className="font-bold text-ink">{deleteTarget.donor}</span> akan dihapus dari data.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteDonation}
                className="rounded-xl bg-rose-500 px-5 py-2 text-xs font-bold text-white transition hover:bg-rose-600"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ── Modal Bukti Transfer Simulasi ── */}
      {selectedProof && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setSelectedProof(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <div>
                <h3 className="text-sm font-extrabold text-ink">Bukti Konfirmasi Transfer</h3>
                <p className="text-[11px] text-muted font-mono">{selectedProof.id} · {selectedProof.gatewayRef}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProof(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {/* Simulated Receipt Preview */}
            <div className="p-5 text-xs space-y-4">
              <div className="rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-5 text-center">
                <div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-sm text-forest">
                  <ShieldCheck size={28} />
                </div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Struk Transfer Resmi Bank</p>
                <p className="text-2xl font-black text-forest mt-1">{money(selectedProof.amount)}</p>
                <p className="text-[11px] text-slate-500 mt-1">{selectedProof.date}</p>

                <div className="mt-4 space-y-2 border-t border-emerald-100 pt-3 text-left">
                  <div className="flex justify-between">
                    <span className="text-muted">Pengirim / Donatur:</span>
                    <span className="font-bold text-ink">{selectedProof.donor}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Metode Pembayaran:</span>
                    <span className="font-bold text-ink">{selectedProof.method}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Program Tujuan:</span>
                    <span className="font-bold text-ink truncate max-w-[200px]">{selectedProof.program}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Status Transaksi:</span>
                    <span className={`font-bold ${selectedProof.status === 'Terverifikasi' ? 'text-emerald-700' : selectedProof.status === 'Menunggu' ? 'text-amber-700' : 'text-rose-700'}`}>
                      {selectedProof.status}
                    </span>
                  </div>
                </div>
              </div>

              {selectedProof.status === 'Menunggu' && (
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectModal(selectedProof)
                    }}
                    className="flex-1 rounded-xl border border-rose-200 bg-rose-50 py-2.5 font-bold text-rose-700 hover:bg-rose-100"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleApprove(selectedProof)
                      setSelectedProof(null)
                    }}
                    className="flex-1 rounded-xl bg-forest py-2.5 font-bold text-white shadow-md hover:bg-forest/90"
                  >
                    Setujui Transaksi
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Alasan Penolakan ── */}
      {rejectModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setRejectModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <XCircle size={24} />
            </div>
            <h3 className="text-center text-base font-extrabold text-ink">Tolak Transaksi {rejectModal.id}?</h3>
            <p className="mt-1 text-center text-xs text-muted">
              Pilih alasan penolakan bukti transaksi donatur {rejectModal.donor}.
            </p>

            <div className="mt-4 space-y-2 text-xs">
              {[
                'Bukti transfer tidak terbaca / tidak valid',
                'Nominal transfer tidak sesuai tagihan',
                'Duplikasi / transaksi fiktif',
                'Mutasi rekening bank tidak ditemukan'
              ].map((reason) => (
                <label
                  key={reason}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 transition ${
                    rejectReason === reason
                      ? 'border-rose-400 bg-rose-50/50 font-semibold text-rose-900'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="rejectReason"
                    value={reason}
                    checked={rejectReason === reason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="text-rose-600 focus:ring-rose-500"
                  />
                  <span>{reason}</span>
                </label>
              ))}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-700 shadow-md"
              >
                Konfirmasi Tolak
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Notifikasi WhatsApp Resmi ── */}
      {waModalDonation && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setWaModalDonation(null)}
        >
          <div
            className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header: WhatsApp Green Bar */}
            <div className="bg-[#075e54] text-white p-4 sm:p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#128c7e] text-white shadow-inner">
                  <MessageSquare size={22} className="fill-white" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                    <span>Notifikasi WhatsApp Resmi</span>
                    <span className="rounded bg-emerald-400/30 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-emerald-100">
                      {waDevice
                        ? `Fonnte: ${waDevice.deviceStatus || waDevice.status || 'Connected'}`
                        : 'Fonnte API'}
                    </span>
                  </h3>
                  <p className="text-[11px] text-emerald-100/80">
                    Ponpes Motivator Qur'an · Ciampea Kab. Bogor
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWaModalDonation(null)}
                className="rounded-xl p-1 text-emerald-200 hover:bg-white/10 hover:text-white transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 text-xs space-y-4">
              {/* Target Donatur & Phone info */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-muted">ID Transaksi:</span>
                  <span className="font-mono font-bold text-ink">{waModalDonation.id}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted">Nama Donatur:</span>
                  <span className="font-bold text-slate-800">{waModalDonation.donor}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted">Program &amp; Nominal:</span>
                  <span className="font-bold text-forest">
                    {money(waModalDonation.amount)} · {waModalDonation.program}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-slate-700">
                      Nomor WhatsApp Penerima:
                    </label>
                    <div className="flex items-center gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setWaMode('backend')}
                        className={`rounded-md px-2 py-0.5 font-bold ${
                          waMode === 'backend' ? 'bg-forest text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        Backend
                      </button>
                      <button
                        type="button"
                        onClick={() => setWaMode('direct')}
                        className={`rounded-md px-2 py-0.5 font-bold ${
                          waMode === 'direct' ? 'bg-forest text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        Direct Fonnte
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={waCustomPhone}
                        onChange={(e) => {
                          setWaCustomPhone(e.target.value)
                          setWaValidateState(null)
                        }}
                        placeholder="08xxxxxxxxxx"
                        className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs font-mono font-bold text-ink outline-none focus:border-forest"
                      />
                    </div>
                    {waMode === 'direct' && (
                      <button
                        type="button"
                        onClick={handleValidateWaPhone}
                        disabled={waValidateState?.loading}
                        className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-[11px] font-bold text-forest hover:bg-emerald-50 disabled:opacity-50"
                        title="Cek nomor terdaftar WA via POST api.fonnte.com/validate"
                      >
                        {waValidateState?.loading ? 'Cek...' : 'Validasi Nomor'}
                      </button>
                    )}
                  </div>
                  {waMode === 'direct' && (
                    <input
                      type="password"
                      value={fonnteToken}
                      onChange={(e) => handleFonnteTokenChange(e.target.value)}
                      placeholder="Token Device Fonnte (Authorization Header)"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-mono outline-none focus:border-forest"
                    />
                  )}
                  {waValidateState && !waValidateState.loading && (
                    <p
                      className={`text-[11px] font-semibold ${
                        waValidateState.valid ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {waValidateState.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Template Message Selector */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                  Pilih Format Pesan WhatsApp:
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleChangeWaTemplate('receipt')}
                    className={`rounded-xl border p-2 text-center transition ${
                      waTemplateType === 'receipt'
                        ? 'border-emerald-600 bg-emerald-50 text-forest font-bold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-[11px]">Tanda Terima &amp; Doa</p>
                    <span className="text-[9px] text-muted">Settlement Sah</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeWaTemplate('reminder')}
                    className={`rounded-xl border p-2 text-center transition ${
                      waTemplateType === 'reminder'
                        ? 'border-emerald-600 bg-emerald-50 text-forest font-bold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-[11px]">Pengingat Bayar</p>
                    <span className="text-[9px] text-muted">Batas Waktu VA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeWaTemplate('distribution')}
                    className={`rounded-xl border p-2 text-center transition ${
                      waTemplateType === 'distribution'
                        ? 'border-emerald-600 bg-emerald-50 text-forest font-bold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-[11px]">Kabar Penyaluran</p>
                    <span className="text-[9px] text-muted">BAST Santri</span>
                  </button>
                </div>
              </div>

              {/* WhatsApp Chat Bubble Live Preview */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-[11px] font-bold text-slate-700">Pratinjau Layar WhatsApp:</span>
                  <span className="text-[10px] text-muted font-mono">Enkripsi End-to-End</span>
                </div>
                <div className="rounded-2xl bg-[#efeae2] p-3 border border-slate-300/80 shadow-inner">
                  <div className="ml-auto max-w-[92%] rounded-xl rounded-tr-none bg-[#dcf8c6] p-3 shadow-xs text-[11px] leading-relaxed text-slate-800 whitespace-pre-line border border-emerald-200/50">
                    {waCustomMessage}
                    <div className="mt-1 flex items-center justify-end gap-1 text-[9px] text-slate-400 font-sans">
                      <span>Baru saja</span>
                      <span className="text-[#34b7f1] font-bold">✓✓</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setWaModalDonation(null)}
                  className="w-full sm:w-auto rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={handleSendDirectWa}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-bold text-forest hover:bg-emerald-50 shadow-xs transition"
                >
                  <ExternalLink size={14} />
                  <span>Buka di Web / App WA</span>
                </button>
                <button
                  type="button"
                  disabled={waSending}
                  onClick={handleSendGatewayWa}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-bold text-white shadow-md shadow-emerald-950/15 hover:bg-forest/90 transition disabled:opacity-60"
                >
                  {waSending ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      <span>Mengirim via Gateway...</span>
                    </>
                  ) : (
                    <>
                      <Send size={14} />
                      <span>Kirim via Fonnte API</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
