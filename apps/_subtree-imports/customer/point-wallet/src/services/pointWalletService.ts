import { api } from '../lib/api'
import type { LineIdentity } from '../lib/liff'

export type PointWalletMember = {
  id?: string
  firstName: string
  lastName: string
  nickname: string
  phone: string
  status?: string
  lineUserId?: string
}

export type PointWallet = {
  member: PointWalletMember
  available: number
  pending: number
  redeemed: number
  lifetime: number
  tier: string
  nextRewardAt: number
}

const walletEndpoint = import.meta.env.VITE_POINT_WALLET_ENDPOINT ?? '/points/wallet'
const scanEndpoint = import.meta.env.VITE_POINT_SCAN_ENDPOINT ?? '/points/scan'

const getFirstValue = (...values: Array<string | null | undefined>) =>
  values.find((value) => value?.trim())?.trim()

const getWalletParams = (lineIdentity?: LineIdentity) => {
  const searchParams = new URLSearchParams(window.location.search)
  const lineUserId = getFirstValue(
    searchParams.get('lineUserId'),
    searchParams.get('line_user_id'),
    import.meta.env.VITE_LINE_USER_ID,
    lineIdentity?.lineUserId,
  )
  const lineIdToken = getFirstValue(
    searchParams.get('lineIdToken'),
    searchParams.get('line_id_token'),
    import.meta.env.VITE_LINE_ID_TOKEN,
    lineIdentity?.lineIdToken,
  )

  return {
    ...(lineUserId ? { lineUserId } : {}),
    ...(lineIdToken ? { lineIdToken } : {}),
  }
}

const getLineHeaders = (lineIdentity?: LineIdentity) => {
  const headers: Record<string, string> = {}

  if (lineIdentity?.lineUserId) {
    headers['X-Line-User-Id'] = lineIdentity.lineUserId
  }
  if (lineIdentity?.lineIdToken) {
    headers['X-Line-ID-Token'] = lineIdentity.lineIdToken
  }
  if (lineIdentity?.lineDisplayName) {
    headers['X-Line-Display-Name'] = lineIdentity.lineDisplayName
  }
  if (lineIdentity?.linePictureUrl) {
    headers['X-Line-Picture-Url'] = lineIdentity.linePictureUrl
  }

  return headers
}

export const getPointWallet = async (lineIdentity?: LineIdentity) => {
  const { data } = await api.get<PointWallet>(walletEndpoint, {
    params: getWalletParams(lineIdentity),
    headers: getLineHeaders(lineIdentity),
  })

  return data
}

export const scanPointCode = async (
  code: string,
  lineIdentity?: LineIdentity,
) => {
  const { data } = await api.post<PointWallet>(
    scanEndpoint,
    {
      code,
      ...getWalletParams(lineIdentity),
    },
    {
      headers: getLineHeaders(lineIdentity),
    },
  )

  return data
}
