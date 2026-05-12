import { useCallback, useEffect, useMemo, useState } from 'react'
import mikiJapanLogo from './assets/miki-japan-logo.jpg'
import {
  getLineIdentity,
  isLiffLoginRedirectError,
  refreshLineLogin,
  type LineIdentity,
} from './lib/liff'
import {
  getPointWallet,
  type PointWallet,
} from './services/pointWalletService'

type ViewStatus = 'loading' | 'ready' | 'error'

const formatter = new Intl.NumberFormat('th-TH')

const rewardThreshold = 60
const expiryDateLabel = '1 พฤษภาคม 2570'

const getLoadErrorMessage = (error: unknown) => {
  const apiMessage = (
    error as { response?: { data?: { message?: string } } }
  )?.response?.data?.message

  return apiMessage ?? 'ไม่สามารถโหลดข้อมูลแต้มได้'
}

const isLineSessionError = (error: unknown) => {
  const apiMessage = (
    error as { response?: { data?: { message?: string } } }
  )?.response?.data?.message
  const errorMessage = error instanceof Error ? error.message : ''
  const message = `${apiMessage ?? ''} ${errorMessage}`.toLowerCase()

  return /lineidtoken|line_id_token|idtoken|id token|token|expired|ยืนยันตัวตน/.test(
    message,
  )
}

const getMemberNo = (id?: string) => {
  const compactId = id?.replace(/\D/g, '').slice(-10)
  return compactId ? `MJ${compactId.padStart(10, '0')}` : 'MJ0000000000'
}

function BellIcon() {
  return (
    <svg aria-hidden="true" className="size-8" fill="none" viewBox="0 0 24 24">
      <path
        d="M18 9.7c0-3.5-2.3-6.2-6-6.2s-6 2.7-6 6.2v3.5l-1.8 2.9h15.6L18 13.2V9.7Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M9.7 19.1c.5.9 1.3 1.4 2.3 1.4s1.8-.5 2.3-1.4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  )
}

function QrIcon() {
  return (
    <svg aria-hidden="true" className="size-9" fill="none" viewBox="0 0 24 24">
      <path
        d="M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M14 14h2.5v2.5H14V14Zm4 0h2v6h-6v-2m4 0h2"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  )
}

function ScanIcon() {
  return (
    <svg aria-hidden="true" className="size-8" fill="none" viewBox="0 0 24 24">
      <path
        d="M8 4H5.8C4.8 4 4 4.8 4 5.8V8m12-4h2.2c1 0 1.8.8 1.8 1.8V8M8 20H5.8A1.8 1.8 0 0 1 4 18.2V16m16 0v2.2c0 1-.8 1.8-1.8 1.8H16"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <path
        d="M7 12h10"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  )
}

function WalletSkeleton() {
  return (
    <div className="space-y-6" role="status">
      <span className="sr-only">กำลังโหลดข้อมูลแต้ม</span>
      <div className="flex items-center gap-4 px-1">
        <div className="skeleton-shimmer size-20 rounded-full" />
        <div className="flex-1 space-y-3">
          <div className="skeleton-shimmer h-6 w-32" />
          <div className="skeleton-shimmer h-9 w-full" />
        </div>
      </div>
      <div className="skeleton-shimmer aspect-[1.62] w-full rounded-[2rem]" />
      <div className="skeleton-shimmer h-20 w-full rounded-full" />
      <div className="space-y-3 px-2">
        <div className="skeleton-shimmer h-10 w-44" />
        <div className="skeleton-shimmer h-4 w-full" />
        <div className="skeleton-shimmer h-6 w-72 max-w-full" />
      </div>
    </div>
  )
}

function App() {
  const [wallet, setWallet] = useState<PointWallet | null>(null)
  const [lineIdentity, setLineIdentity] = useState<LineIdentity | null>(null)
  const [viewStatus, setViewStatus] = useState<ViewStatus>('loading')
  const [notice, setNotice] = useState('')

  const loadWallet = useCallback(async () => {
    try {
      const identity = await getLineIdentity()
      const walletData = await getPointWallet(identity)
      setLineIdentity(identity)
      setWallet(walletData)
      setNotice('')
      setViewStatus('ready')
    } catch (error) {
      if (isLiffLoginRedirectError(error)) {
        return
      }

      if (isLineSessionError(error)) {
        try {
          await refreshLineLogin()
        } catch (refreshError) {
          if (isLiffLoginRedirectError(refreshError)) {
            return
          }
        }
      }

      setWallet(null)
      setNotice(getLoadErrorMessage(error))
      setViewStatus('error')
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(loadWallet)
  }, [loadWallet])

  const displayName = useMemo(() => {
    if (!wallet) {
      return ''
    }

    return `${wallet.member.firstName} ${wallet.member.lastName}`.trim()
  }, [wallet])

  const progress = useMemo(() => {
    if (!wallet) {
      return 0
    }

    return Math.min((wallet.available / rewardThreshold) * 100, 100)
  }, [wallet])

  const pointsToNextTier = wallet
    ? Math.max(rewardThreshold - wallet.available, 0)
    : rewardThreshold

  return (
    <main className="min-h-dvh bg-[var(--color-wallet-bg)] text-white">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+28px)] pt-[calc(env(safe-area-inset-top)+28px)]">
        {viewStatus === 'loading' ? <WalletSkeleton /> : null}

        {notice && viewStatus === 'error' ? (
          <div
            className="rounded-[2rem] bg-white px-5 py-5 text-center text-sm leading-6 text-[var(--color-error)] shadow-lg"
            role="status"
          >
            {notice}
          </div>
        ) : null}

        {wallet && viewStatus === 'ready' ? (
          <div className="flex flex-1 flex-col">
            <header className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-4">
                <img
                  alt={displayName}
                  className="size-20 shrink-0 rounded-full border-2 border-white/20 object-cover shadow-lg"
                  src={lineIdentity?.linePictureUrl || mikiJapanLogo}
                />
                <div className="min-w-0">
                  <p className="text-2xl font-light leading-tight text-white/90">
                    ยินดีต้อนรับ
                  </p>
                  <h1 className="mt-2 truncate text-3xl font-bold leading-tight text-white">
                    {displayName}
                  </h1>
                </div>
              </div>

              <button
                aria-label="การแจ้งเตือน"
                className="grid size-16 shrink-0 place-items-center rounded-full bg-white text-[var(--color-wallet-bg)] shadow-lg"
                type="button"
              >
                <BellIcon />
              </button>
            </header>

            <section className="relative mt-8 overflow-hidden rounded-[2rem] border border-white/20 bg-[var(--color-card)] px-5 py-6 shadow-2xl">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,.35),transparent_32%),linear-gradient(135deg,rgba(255,255,255,.14),transparent_45%,rgba(70,41,24,.2))]" />
              <div className="relative flex justify-center">
                <img
                  alt="Miki Japan"
                  className="size-28 rounded-full border-4 border-white bg-white object-cover shadow-lg"
                  src={mikiJapanLogo}
                />
                <button
                  aria-label="แสดง QR Code"
                  className="absolute right-0 top-3 grid size-16 place-items-center rounded-full bg-white text-[var(--color-card)] shadow-lg"
                  type="button"
                >
                  <QrIcon />
                </button>
              </div>

              <div className="relative mt-7 text-center">
                <p className="text-4xl font-light tracking-wide text-white/95">
                  Miki Japan
                </p>
                <p className="mt-2 text-5xl font-semibold leading-tight text-white">
                  Member
                </p>
              </div>

              <div className="relative mt-7 flex items-end justify-between gap-4 text-white">
                <div>
                  <p className="text-lg font-semibold">Member no.</p>
                  <p className="mt-1 text-lg font-medium tracking-wider">
                    {getMemberNo(wallet.member.id)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-semibold">Valid till</p>
                  <p className="mt-1 text-lg font-medium">{expiryDateLabel}</p>
                </div>
              </div>
            </section>

            <button
              className="mt-5 flex min-h-20 w-full items-center justify-center gap-4 rounded-full bg-white px-6 text-xl font-semibold tracking-wide text-[var(--color-card)] shadow-xl"
              type="button"
            >
              <ScanIcon />
              <span>สแกน QR Code สะสมคะแนน</span>
            </button>

            <section className="mt-8">
              <p className="text-4xl font-light leading-tight text-white">
                {formatter.format(wallet.available)} / {formatter.format(rewardThreshold)} คะแนน
              </p>
              <div className="relative mt-5 h-4 rounded-full bg-black/45 shadow-inner">
                <div
                  className="h-full rounded-full bg-[var(--color-cream)] transition-[width] duration-500"
                  style={{ width: `${progress}%` }}
                />
                <img
                  alt=""
                  className="absolute top-1/2 size-9 -translate-y-1/2 rounded-full border-2 border-[var(--color-wallet-bg)] object-cover shadow-md"
                  src={mikiJapanLogo}
                  style={{ left: `calc(${progress}% - 18px)` }}
                />
              </div>
              <p className="mt-7 text-xl font-semibold leading-8 text-white">
                สะสมอีก {formatter.format(pointsToNextTier)} คะแนน เพื่อเลื่อนขั้นเป็นระดับ SILVER
              </p>
              <p className="mt-3 text-base leading-7 text-white/85">
                คะแนนทั้งหมดจะหมดอายุในวันที่ {expiryDateLabel}
              </p>
            </section>
          </div>
        ) : null}
      </div>
    </main>
  )
}

export default App
