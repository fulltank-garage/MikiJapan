import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser'
import { NotFoundException } from '@zxing/library'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import mikiJapanLogo from './assets/miki-japan-logo.jpg'
import {
  getLineIdentity,
  isLiffLoginRedirectError,
  refreshLineLogin,
  type LineIdentity,
} from './lib/liff'
import {
  getPointWallet,
  scanPointCode,
  type PointWallet,
} from './services/pointWalletService'

type ViewStatus = 'loading' | 'ready' | 'error'
type ScanStatus = 'idle' | 'starting' | 'scanning' | 'submitting' | 'success' | 'error'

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

function CloseIcon() {
  return (
    <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24">
      <path
        d="m6 6 12 12M18 6 6 18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  )
}

type QrScannerDialogProps = {
  isOpen: boolean
  status: ScanStatus
  message: string
  onClose: () => void
  onScan: (code: string) => Promise<void>
}

function QrScannerDialog({
  isOpen,
  status,
  message,
  onClose,
  onScan,
}: QrScannerDialogProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const controlsRef = useRef<IScannerControls | null>(null)
  const readerRef = useRef<BrowserQRCodeReader | null>(null)
  const isResolvingRef = useRef(false)
  const [cameraMessage, setCameraMessage] = useState('')
  const [scannerStatus, setScannerStatus] = useState<ScanStatus>('idle')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!isOpen) {
      controlsRef.current?.stop()
      controlsRef.current = null
      isResolvingRef.current = false
      return
    }

    let isMounted = true
    const reader = new BrowserQRCodeReader()
    readerRef.current = reader
    queueMicrotask(() => {
      if (!isMounted) {
        return
      }

      setScannerStatus('starting')
      setCameraMessage('กำลังเปิดกล้อง')
    })

    const startScanner = async () => {
      try {
        if (!videoRef.current) {
          throw new Error('video element is not ready')
        }

        const videoInputDevices =
          await BrowserQRCodeReader.listVideoInputDevices()
        const backCamera =
          videoInputDevices.find((device) =>
            /back|rear|environment|หลัง/i.test(device.label),
          ) ?? videoInputDevices[0]

        const controls = await reader.decodeFromVideoDevice(
          backCamera?.deviceId,
          videoRef.current,
          (result, error) => {
            if (result && !isResolvingRef.current) {
              isResolvingRef.current = true
              controlsRef.current?.stop()
              void onScan(result.getText())
              return
            }

            if (error && !(error instanceof NotFoundException)) {
              setCameraMessage('อ่าน QR Code ไม่สำเร็จ กรุณาลองขยับกล้องอีกครั้ง')
            }
          },
        )

        if (!isMounted) {
          controls.stop()
          return
        }

        controlsRef.current = controls
        setScannerStatus('scanning')
        setCameraMessage('วาง QR Code ให้อยู่ในกรอบสแกน')
      } catch {
        if (!isMounted) {
          return
        }

        setScannerStatus('error')
        setCameraMessage('ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตการใช้กล้องแล้วลองใหม่')
      }
    }

    void startScanner()

    return () => {
      isMounted = false
      controlsRef.current?.stop()
      controlsRef.current = null
      readerRef.current = null
    }
  }, [isOpen, onScan, retryKey])

  if (!isOpen) {
    return null
  }

  const visibleStatus = status === 'idle' ? scannerStatus : status
  const visibleMessage = message || cameraMessage
  const canRetry = visibleStatus === 'error'

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end bg-black/55 px-3 pb-3 pt-[calc(env(safe-area-inset-top)+12px)] sm:items-center sm:justify-center"
      role="dialog"
    >
      <div className="w-full max-w-md overflow-hidden rounded-[1.75rem] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
          <div>
            <p className="text-sm font-medium text-[var(--color-muted)]">
              Miki Japan
            </p>
            <h2 className="text-lg font-semibold text-[var(--color-text)]">
              สแกน QR Code สะสมคะแนน
            </h2>
          </div>
          <button
            aria-label="ปิดสแกน QR Code"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-[var(--color-border)] text-[var(--color-primary-dark)]"
            onClick={onClose}
            type="button"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="p-4">
          <div className="relative overflow-hidden rounded-[1.25rem] bg-black">
            <video
              className="aspect-[3/4] w-full object-cover"
              muted
              playsInline
              ref={videoRef}
            />
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="size-56 max-h-[70%] max-w-[70%] rounded-[1.25rem] border-4 border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,.28)]" />
            </div>
          </div>

          <div
            className="mt-4 rounded-[1.25rem] border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-center text-sm font-medium text-[var(--color-text)]"
            role="status"
          >
            {visibleStatus === 'submitting'
              ? 'อ่าน QR Code แล้ว กำลังบันทึกคะแนน'
              : visibleMessage}
          </div>

          {canRetry ? (
            <button
              className="mt-3 min-h-12 w-full rounded-[1rem] bg-[var(--color-primary)] px-4 text-sm font-semibold text-white"
              onClick={() => {
                controlsRef.current?.stop()
                controlsRef.current = null
                setScannerStatus('idle')
                setCameraMessage('')
                isResolvingRef.current = false
                setRetryKey((current) => current + 1)
              }}
              type="button"
            >
              ลองเปิดกล้องอีกครั้ง
            </button>
          ) : null}
        </div>
      </div>
    </div>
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
  const [isScannerOpen, setIsScannerOpen] = useState(false)
  const [scanStatus, setScanStatus] = useState<ScanStatus>('idle')
  const [scanMessage, setScanMessage] = useState('')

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

  const closeScanner = useCallback(() => {
    setIsScannerOpen(false)
    setScanStatus('idle')
    setScanMessage('')
  }, [])

  const handleScan = useCallback(
    async (code: string) => {
      setScanStatus('submitting')
      setScanMessage('')

      try {
        const updatedWallet = await scanPointCode(code, lineIdentity ?? undefined)
        setWallet(updatedWallet)
        setScanStatus('success')
        setScanMessage('บันทึกคะแนนเรียบร้อยแล้ว')
        window.setTimeout(closeScanner, 900)
      } catch (error) {
        const apiMessage = (
          error as { response?: { data?: { message?: string } } }
        )?.response?.data?.message
        setScanStatus('error')
        setScanMessage(
          apiMessage ??
            'สแกน QR Code ได้แล้ว แต่ยังไม่สามารถบันทึกคะแนนได้ กรุณาลองใหม่อีกครั้ง',
        )
      }
    },
    [closeScanner, lineIdentity],
  )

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
              onClick={() => {
                setScanStatus('idle')
                setScanMessage('')
                setIsScannerOpen(true)
              }}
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
      <QrScannerDialog
        isOpen={isScannerOpen}
        message={scanMessage}
        onClose={closeScanner}
        onScan={handleScan}
        status={scanStatus}
      />
    </main>
  )
}

export default App
