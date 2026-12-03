import { toast } from 'sonner'
import { registerSW } from 'virtual:pwa-register'

const HOUR = 60 * 60 * 1000

/**
 * Looks for a newer version of the app when it opens, when the tab comes back into view and every hour, and offers it
 * with an Update button. It never reloads by itself: someone may be part way through recording a trip.
 */
export function watchForUpdates() {
  const updateSW = registerSW({
    onNeedRefresh() {
      toast('A new version is available', {
        id: 'app-update',
        duration: Infinity,
        action: { label: 'Update', onClick: () => void updateSW(true) },
      })
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => void registration.update().catch(() => {})
      setInterval(check, HOUR)
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    },
  })
}
