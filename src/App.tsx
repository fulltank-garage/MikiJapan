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
    <div className="space-y-4" role="status">
      <span className="sr-only">กำลังโหลดข้อมูลแต้ม</span>
      <div className="rounded-[1.5rem] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="skeleton-shimmer size-16 rounded-full" />
          <div className="flex-1 space-y-3">
            <div className="skeleton-shimmer h-5 w-28" />
            <div className="skeleton-shimmer h-8 w-full" />
          </div>
        </div>
        <div className="skeleton-shimmer mt-5 aspect-[1.62] w-full rounded-[1.25rem]" />
      </div>
      <div className="skeleton-shimmer h-16 w-full rounded-[1.25rem]" />
      <div className="rounded-[1.5rem] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
        <div className="skeleton-shimmer h-8 w-36" />
        <div className="skeleton-shimmer mt-4 h-4 w-full" />
        <div className="skeleton-shimmer mt-3 h-5 w-64 max-w-full" />
      </div>
    </div>
  )
}

function AppHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-[var(--color-border)] bg-[color:var(--color-surface)]/95 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+14px)] shadow-sm backdrop-blur">
      <div className="mx-auto flex w-full max-w-md items-center gap-3">
        <img
          alt="Miki Japan"
          className="size-10 shrink-0 rounded-full border border-[var(--color-border)] object-cover shadow-sm"
          height="40"
          src={mikiJapanLogo}
          width="40"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-[var(--color-muted)]">
            Miki Japan
          </p>
          <h1 className="truncate text-lg font-semibold text-[var(--color-text)]">
            กระเป๋าสะสมแต้ม
          </h1>
        </div>
      </div>
    </header>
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
    <main className="min-h-dvh bg-[var(--color-bg)] text-[var(--color-text)]">
      <AppHeader />
      <section className="mx-auto flex min-h-[calc(100dvh-74px)] w-full max-w-md flex-col px-4 py-5">
        {viewStatus === 'loading' ? <WalletSkeleton /> : null}

        {notice && viewStatus === 'error' ? (
          <div
            className="rounded-[1.5rem] border border-[color:var(--color-error)]/25 bg-[#fff1eb] px-5 py-5 text-center text-sm leading-6 text-[var(--color-error)] shadow-sm"
            role="status"
          >
            {notice}
          </div>
        ) : null}

        {wallet && viewStatus === 'ready' ? (
          <div className="flex flex-1 flex-col pb-[calc(env(safe-area-inset-bottom)+24px)]">
            <section className="rounded-[1.5rem] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
              <div className="flex min-w-0 items-center gap-4">
                <img
                  alt={displayName}
                  className="size-16 shrink-0 rounded-full border border-[var(--color-border)] object-cover shadow-sm"
                  src={lineIdentity?.linePictureUrl || mikiJapanLogo}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--color-muted)]">
                    ยินดีต้อนรับ
                  </p>
                  <h2 className="mt-1 truncate text-2xl font-bold leading-tight text-[var(--color-text)]">
                    {displayName}
                  </h2>
                </div>
              </div>
            </section>

            <section className="relative mt-4 overflow-hidden rounded-[1.75rem] border border-[var(--color-border)] bg-[var(--color-primary)] px-5 py-6 text-white shadow-lg">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,.22),transparent_34%),linear-gradient(135deg,rgba(255,255,255,.1),transparent_45%,rgba(70,41,24,.24))]" />
              <div className="relative flex items-start justify-between gap-4">
                <img
                  alt="Miki Japan"
                  className="size-24 rounded-full border-4 border-white bg-white object-cover shadow-lg"
                  src={mikiJapanLogo}
                />
                <div className="flex items-center gap-3">
                  <button
                    aria-label="การแจ้งเตือน"
                    className="grid size-12 place-items-center rounded-full bg-white text-[var(--color-primary-dark)] shadow-md"
                    type="button"
                  >
                    <BellIcon />
                  </button>
                  <button
                    aria-label="แสดง QR Code"
                    className="grid size-12 place-items-center rounded-full bg-white text-[var(--color-primary-dark)] shadow-md"
                    type="button"
                  >
                    <QrIcon />
                  </button>
                </div>
              </div>

              <div className="relative mt-6 text-center">
                <p className="text-3xl font-light tracking-wide text-white/95">
                  Miki Japan
                </p>
                <p className="mt-1 text-4xl font-semibold leading-tight text-white">
                  Member
                </p>
              </div>

              <div className="relative mt-6 flex items-end justify-between gap-4 text-white">
                <div>
                  <p className="text-sm font-semibold text-white/85">Member no.</p>
                  <p className="mt-1 text-base font-medium tracking-wider">
                    {getMemberNo(wallet.member.id)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-white/85">Valid till</p>
                  <p className="mt-1 text-base font-medium">{expiryDateLabel}</p>
                </div>
              </div>
            </section>

            <button
              className="mt-4 flex min-h-16 w-full items-center justify-center gap-3 rounded-[1.25rem] bg-[var(--color-primary)] px-5 text-base font-semibold tracking-wide text-white shadow-sm transition active:scale-[0.99]"
              type="button"
            >
              <ScanIcon />
              <span>สแกน QR Code สะสมคะแนน</span>
            </button>

            <section className="mt-4 rounded-[1.5rem] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
              <p className="text-3xl font-semibold leading-tight text-[var(--color-text)]">
                {formatter.format(wallet.available)} / {formatter.format(rewardThreshold)} คะแนน
              </p>
              <div className="relative mt-5 h-4 rounded-full bg-[var(--color-surface-strong)] shadow-inner">
                <div
                  className="h-full rounded-full bg-[var(--color-primary)] transition-[width] duration-500"
                  style={{ width: `${progress}%` }}
                />
                <img
                  alt=""
                  className="absolute top-1/2 size-9 -translate-y-1/2 rounded-full border-2 border-[var(--color-surface)] object-cover shadow-md"
                  src={mikiJapanLogo}
                  style={{ left: `calc(${progress}% - 18px)` }}
                />
              </div>
              <p className="mt-6 text-lg font-semibold leading-8 text-[var(--color-text)]">
                สะสมอีก {formatter.format(pointsToNextTier)} คะแนน เพื่อเลื่อนขั้นเป็นระดับ SILVER
              </p>
              <p className="mt-2 text-sm leading-6 text-[var(--color-muted)]">
                คะแนนทั้งหมดจะหมดอายุในวันที่ {expiryDateLabel}
              </p>
            </section>
          </div>
        ) : null}
      </section>
    </main>
  )
}

export default App
