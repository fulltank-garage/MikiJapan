import { useCallback, useEffect, useMemo, useState } from 'react'
import mikiJapanLogo from './assets/miki-japan-logo.jpg'
import {
  getLineIdentity,
  isLiffLoginRedirectError,
  refreshLineLogin,
} from './lib/liff'
import {
  getPointWallet,
  type PointWallet,
} from './services/pointWalletService'

type ViewStatus = 'loading' | 'ready' | 'error'

const formatter = new Intl.NumberFormat('th-TH')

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

function WalletSkeleton() {
  return (
    <div className="space-y-4" role="status">
      <span className="sr-only">กำลังโหลดข้อมูลแต้ม</span>
      <div className="rounded-[1.75rem] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="skeleton-shimmer h-5 w-28" />
        <div className="skeleton-shimmer mt-5 h-20 w-full" />
        <div className="skeleton-shimmer mt-5 h-3 w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="skeleton-shimmer h-4 w-16" />
          <div className="skeleton-shimmer mt-4 h-10 w-full" />
        </div>
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="skeleton-shimmer h-4 w-16" />
          <div className="skeleton-shimmer mt-4 h-10 w-full" />
        </div>
      </div>
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <div className="skeleton-shimmer h-4 w-24" />
        <div className="skeleton-shimmer mt-4 h-24 w-full" />
      </div>
    </div>
  )
}

function App() {
  const [wallet, setWallet] = useState<PointWallet | null>(null)
  const [viewStatus, setViewStatus] = useState<ViewStatus>('loading')
  const [notice, setNotice] = useState('')

  const loadWallet = useCallback(async () => {
    try {
      const lineIdentity = await getLineIdentity()
      const walletData = await getPointWallet(lineIdentity)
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

  const pointsToNextReward = useMemo(() => {
    if (!wallet) {
      return 0
    }

    return Math.max(wallet.nextRewardAt - wallet.available, 0)
  }, [wallet])

  const rewardProgress = useMemo(() => {
    if (!wallet?.nextRewardAt) {
      return 0
    }

    return Math.min(Math.round((wallet.available / wallet.nextRewardAt) * 100), 100)
  }, [wallet])

  return (
    <main className="min-h-dvh bg-[var(--color-bg)] text-[var(--color-text)]">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <header className="sticky top-0 z-10 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 pb-3 pt-[calc(env(safe-area-inset-top)+14px)]">
          <div className="flex items-center gap-3">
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
                กระเป๋าแต้ม
              </h1>
            </div>
          </div>
        </header>

        <section className="flex-1 px-4 py-5">
          {viewStatus === 'loading' ? <WalletSkeleton /> : null}

          {notice && viewStatus === 'error' ? (
            <div
              className="rounded-2xl border border-[color:var(--color-error)]/25 bg-[#fff1eb] px-4 py-4 text-sm leading-6 text-[var(--color-error)]"
              role="status"
            >
              {notice}
            </div>
          ) : null}

          {wallet && viewStatus === 'ready' ? (
            <div className="space-y-4 pb-[calc(env(safe-area-inset-bottom)+24px)]">
              <section className="overflow-hidden rounded-[1.75rem] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm">
                <div className="bg-[var(--color-primary)] px-5 py-5 text-white">
                  <p className="text-sm font-medium opacity-85">
                    {wallet.member.nickname || wallet.member.firstName}
                  </p>
                  <div className="mt-3 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-sm opacity-85">แต้มคงเหลือ</p>
                      <p className="mt-1 text-5xl font-bold leading-none">
                        {formatter.format(wallet.available)}
                      </p>
                    </div>
                    <div className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold">
                      {wallet.tier}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[var(--color-muted)]">
                      เป้าหมายรางวัลถัดไป
                    </span>
                    <span className="font-semibold text-[var(--color-primary-dark)]">
                      {rewardProgress}%
                    </span>
                  </div>
                  <div className="mt-3 h-3 overflow-hidden rounded-full bg-[var(--color-surface-strong)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-primary)] transition-[width] duration-500"
                      style={{ width: `${rewardProgress}%` }}
                    />
                  </div>
                  <p className="mt-3 text-sm leading-6 text-[var(--color-muted)]">
                    เหลืออีก {formatter.format(pointsToNextReward)} แต้ม ถึงเป้าหมาย {formatter.format(wallet.nextRewardAt)} แต้ม
                  </p>
                </div>
              </section>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                  <p className="text-sm font-medium text-[var(--color-muted)]">
                    รอเข้าแต้ม
                  </p>
                  <p className="mt-2 text-3xl font-bold text-[var(--color-text)]">
                    {formatter.format(wallet.pending)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                  <p className="text-sm font-medium text-[var(--color-muted)]">
                    ใช้ไปแล้ว
                  </p>
                  <p className="mt-2 text-3xl font-bold text-[var(--color-text)]">
                    {formatter.format(wallet.redeemed)}
                  </p>
                </div>
              </div>

              <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h2 className="text-lg font-semibold text-[var(--color-text)]">
                  สถานะบัญชีแต้ม
                </h2>
                <div className="mt-4 space-y-3 text-sm leading-6 text-[var(--color-muted)]">
                  <div className="flex items-center justify-between gap-3">
                    <span>สมาชิก</span>
                    <span className="font-semibold text-[var(--color-text)]">
                      {wallet.member.firstName} {wallet.member.lastName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>แต้มสะสมทั้งหมด</span>
                    <span className="font-semibold text-[var(--color-text)]">
                      {formatter.format(wallet.lifetime)} แต้ม
                    </span>
                  </div>
                </div>
              </section>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  )
}

export default App
