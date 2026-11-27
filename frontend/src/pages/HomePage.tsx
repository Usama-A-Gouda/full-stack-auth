import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/modules/auth/auth-context';
import { GeneralError } from '@/modules/auth/GeneralError';
import { toApiError } from '@/services/api.service';
import type { ErrorCode } from '@/constants/error-codes';
export default function HomePage() {
  const { t } = useTranslation();
  const { auth, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<ErrorCode | null>(null);
  if (auth.status !== 'authenticated') return null;
  async function logout() {
    setBusy(true);
    setErrorCode(null);
    try {
      await signOut();
    } catch (error) {
      setErrorCode(toApiError(error).errors[0]?.code ?? null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="home-shell">
      <header className="home-header">
        <span className="brand">
          Auth<span className="brand-dot">.</span>
        </span>
        <LanguageSwitcher />
      </header>
      <section className="home-card">
        <h1 dir="ltr" className="welcome-title">
          {t('welcome')}
        </h1>
        <p>{t('greeting', { name: auth.user.name })}</p>
        <GeneralError code={errorCode} />
        <Button onClick={() => void logout()} disabled={busy}>
          {busy ? t('loggingOut') : t('logout')}
        </Button>
      </section>
    </main>
  );
}
