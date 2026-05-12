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
    <svg aria-hidden="true" className="size-7" fill="none" viewBox="0 0 24 24">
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

function BackIcon() {
  return (
    <svg aria-hidden="true" className="size-7" fill="none" viewBox="0 0 24 24">
      <path
        d="M15 6 9 12l6 6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.4"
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

function CameraIcon() {
  return (
    <svg aria-hidden="true" className="size-5" fill="currentColor" viewBox="0 0 24 24">
      <path d="M9.2 4.5 7.8 6.3H5.7A3.7 3.7 0 0 0 2 10v6.3A3.7 3.7 0 0 0 5.7 20h12.6a3.7 3.7 0 0 0 3.7-3.7V10a3.7 3.7 0 0 0-3.7-3.7h-2.1l-1.4-1.8H9.2Zm2.8 4a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2Zm0 2.2a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8Z" />
    </svg>
  )
}

function RefreshIcon() {
  return (
    <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24">
      <path
        d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  )
}

function StopIcon() {
  return <span aria-hidden="true" className="size-3 rounded-[2px] bg-current" />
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
  const [isCameraActive, setIsCameraActive] = useState(false)
  const [cameraMessage, setCameraMessage] = useState('')
  const [scannerStatus, setScannerStatus] = useState<ScanStatus>('idle')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!isOpen || !isCameraActive) {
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
  }, [isCameraActive, isOpen, onScan, retryKey])

  if (!isOpen) {
    return null
  }

  const visibleStatus = isCameraActive && status === 'idle' ? scannerStatus : status
  const visibleMessage = message || cameraMessage
  const isScanning = isCameraActive && visibleStatus !== 'error'

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 bg-white text-[#111]"
      role="dialog"
    >
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-[calc(env(safe-area-inset-top)+18px)]">
        <div className="grid grid-cols-[44px_1fr_44px] items-center gap-2">
          <button
            aria-label="ย้อนกลับ"
            className="grid size-11 place-items-center rounded-full text-[#111]"
            onClick={() => {
              setIsCameraActive(false)
              onClose()
            }}
            type="button"
          >
            <BackIcon />
          </button>
          <div className="min-w-0 text-center">
            <h2 className="truncate text-lg font-semibold">Miki Japan</h2>
            <p className="truncate text-sm text-black/35">miki-japan-point-wallet</p>
          </div>
          <button
            aria-label="ปิดสแกน QR Code"
            className="grid size-11 place-items-center rounded-full text-[#111]"
            onClick={() => {
              setIsCameraActive(false)
              onClose()
            }}
            type="button"
          >
            <CloseIcon />
          </button>
        </div>

        <button
          aria-label="ย้อนกลับ"
          className="mt-7 grid size-12 place-items-center rounded-full bg-[#222] text-white shadow-md"
          onClick={() => {
            setIsCameraActive(false)
            onClose()
          }}
          type="button"
        >
          <BackIcon />
        </button>

        <div className="flex flex-1 flex-col items-center">
          <h1 className="mt-14 text-center text-4xl font-medium tracking-wide">
            สแกน QR Code
          </h1>

          <div className="mt-12 flex min-h-[320px] w-full items-center justify-center">
            {isScanning ? (
              <div className="relative w-full max-w-[320px] overflow-hidden rounded-[1.25rem] border-[5px] border-white bg-black shadow-[0_18px_42px_rgba(0,0,0,.28)]">
                <video
                  className="aspect-square w-full object-cover"
                  muted
                  playsInline
                  ref={videoRef}
                />
              </div>
            ) : (
              <p className="px-8 text-center text-xl font-normal text-[#333]">
                กดปุ่มด้านล่างเพื่อเริ่มสแกน
              </p>
            )}
          </div>

          <div
            className="mt-auto min-h-8 text-center text-xl font-normal text-[#222]"
            role="status"
          >
            {visibleStatus === 'submitting'
              ? 'อ่าน QR Code แล้ว กำลังบันทึกคะแนน'
              : isCameraActive
                ? visibleMessage
                : ''}
          </div>

          <button
            className="mt-4 flex items-center justify-center gap-2 text-xl font-normal text-[#222]"
            onClick={() => {
              const shouldRestartCamera = isCameraActive
              controlsRef.current?.stop()
              controlsRef.current = null
              setScannerStatus('idle')
              setCameraMessage('')
              setIsCameraActive(false)
              isResolvingRef.current = false
              if (shouldRestartCamera) {
                queueMicrotask(() => {
                  setIsCameraActive(true)
                  setRetryKey((current) => current + 1)
                })
              }
            }}
            type="button"
          >
            <span>รีเฟรช</span>
            <RefreshIcon />
          </button>

          <button
            className={`mt-10 flex min-h-20 w-full max-w-[360px] items-center justify-center gap-4 rounded-full px-8 text-xl font-medium tracking-[0.08em] shadow-sm transition active:scale-[0.99] ${
              isScanning
                ? 'bg-[#e8382f] text-black'
                : 'bg-[#48b74f] text-black'
            }`}
            onClick={() => {
              if (isScanning) {
                controlsRef.current?.stop()
                controlsRef.current = null
                setIsCameraActive(false)
                setScannerStatus('idle')
                setCameraMessage('')
                isResolvingRef.current = false
                return
              }

              setScannerStatus('idle')
              setCameraMessage('')
              setIsCameraActive(true)
            }}
            type="button"
          >
            {isScanning ? <StopIcon /> : <CameraIcon />}
            <span>{isScanning ? 'หยุดสแกน' : 'เริ่มสแกน QR Code'}</span>
          </button>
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
    <header className="sticky top-0 z-10 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 pb-3 pt-[calc(env(safe-area-inset-top)+14px)] shadow-sm">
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

            <section className="relative mt-4 aspect-[1.586/1] overflow-hidden rounded-[1rem] border border-[color:var(--color-border)] bg-[var(--color-primary)] px-5 py-4 text-white shadow-[0_14px_26px_rgba(77,53,39,.18)]">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(255,255,255,.24),transparent_30%),linear-gradient(135deg,rgba(255,255,255,.12),transparent_48%,rgba(70,41,24,.24))]" />
              <div className="relative flex items-start justify-center">
                <img
                  alt="Miki Japan"
                  className="size-16 rounded-full border-[3px] border-white bg-white object-cover shadow-md"
                  src={mikiJapanLogo}
                />
              </div>

              <div className="relative mt-4 text-center">
                <p className="text-2xl font-light tracking-wide text-white/95">
                  Miki Japan
                </p>
                <p className="mt-0.5 text-3xl font-semibold leading-tight text-white">
                  Member
                </p>
              </div>

              <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-4 text-white">
                <div>
                  <p className="text-xs font-semibold text-white/85">Member no.</p>
                  <p className="mt-1 text-sm font-medium tracking-wider">
                    {getMemberNo(wallet.member.id)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-white/85">Valid till</p>
                  <p className="mt-1 text-sm font-medium">{expiryDateLabel}</p>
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
