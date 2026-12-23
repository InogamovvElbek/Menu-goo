import { GoogleLogin } from '@react-oauth/google'
import { api } from './api'
import type { Tokens } from './api'
import { useT } from './i18n'

export const GOOGLE_ENABLED = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID)

/** Google button that swaps the ID token for our tokens at `url`. */
export function GoogleSignIn({ url, onTokens, onError }: {
  url: string
  onTokens: (tokens: Tokens) => void
  onError: (error: unknown) => void
}) {
  const { t } = useT()
  if (!GOOGLE_ENABLED) return null
  return (
    <div className="flex justify-center [color-scheme:light]">
      <GoogleLogin
        onSuccess={async ({ credential }) => {
          if (!credential) return onError(t('login.googleNoToken'))
          try {
            onTokens((await api.post<Tokens>(url, { credential })).data)
          } catch (e) {
            onError(e)
          }
        }}
        onError={() => onError(t('login.googleFail'))}
        shape="pill"
        theme="filled_black"
      />
    </div>
  )
}
