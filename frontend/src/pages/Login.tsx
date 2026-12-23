import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { errMsg, setTokens } from '../api'
import type { Tokens } from '../api'
import { GOOGLE_ENABLED, GoogleSignIn } from '../google'
import { useT } from '../i18n'
import { ErrorBox, Icon, card } from '../ui'

export default function Login() {
  const { t } = useT()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [error, setError] = useState('')

  return (
    <div className="mx-auto max-w-sm animate-rise pt-4 sm:pt-10">
      <div className={`${card} relative overflow-hidden p-6 sm:p-8`}>
        <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-brand-500/20 blur-3xl" aria-hidden="true" />
        <span className="mb-5 grid size-12 place-items-center rounded-2xl bg-brand-500/15 text-brand-500 ring-1 ring-brand-500/25">
          <Icon name="mail" className="size-6" />
        </span>
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">{t('login.welcome')}</h1>
        <p className="mb-6 mt-1.5 text-muted">{GOOGLE_ENABLED ? t('login.lead') : t('login.unavailable')}</p>
        <GoogleSignIn
          url="/auth/google/"
          onTokens={(data) => {
            const { is_staff, is_waiter, ...tokens } = data as Tokens & { is_staff: boolean; is_waiter: boolean }
            setTokens('guest', tokens)
            if (is_staff) setTokens('admin', tokens)
            if (is_waiter) setTokens('waiter', tokens)
            navigate(from ?? (is_staff ? '/admin-panel' : is_waiter ? '/waiter' : '/book'), { replace: true })
          }}
          onError={(e) => setError(typeof e === 'string' ? e : errMsg(e))}
        />
        <ErrorBox>{error}</ErrorBox>
      </div>
    </div>
  )
}
