import ErrorApp from './features/error/App'
import MenuSyncApp from './features/menu-sync/App'
import PointWalletApp from './features/point-wallet/App'
import ProfileApp from './features/profile/App'
import PromotionApp from './features/promotion/App'
import RegisterApp from './features/register/App'
import VerifyApp from './features/verify/App'

const routes = [
  { app: <PointWalletApp />, paths: ['/', '/point-wallet', '/wallet'] },
  { app: <VerifyApp />, paths: ['/verify'] },
  { app: <MenuSyncApp />, paths: ['/menu-sync', '/menusync'] },
  { app: <ProfileApp />, paths: ['/profile'] },
  { app: <ErrorApp />, paths: ['/error'] },
  { app: <PromotionApp />, paths: ['/promotion', '/promo'] },
  { app: <RegisterApp />, paths: ['/register'] },
]

function App() {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/'
  const route = routes.find((item) => item.paths.includes(pathname))

  return route?.app ?? <ErrorApp />
}

export default App
