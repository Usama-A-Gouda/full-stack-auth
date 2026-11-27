import { Navigate, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/modules/auth/auth-context';
import { ROUTES } from '@/constants/routes';
function PendingAuth() {
  const { t } = useTranslation();
  const { auth, retry } = useAuth();
  return (
    <main className="center">
      <div className="card" role="status">
        <h1>
          {auth.status === 'loading'
            ? t('checkingSession')
            : t('serviceUnavailable')}
        </h1>
        {auth.status === 'unavailable' && (
          <Button onClick={() => void retry()}>{t('retry')}</Button>
        )}
      </div>
    </main>
  );
}
export function ProtectedRoute() {
  const { auth } = useAuth();
  if (auth.status === 'loading' || auth.status === 'unavailable')
    return <PendingAuth />;
  return auth.status === 'authenticated' ? (
    <Outlet />
  ) : (
    <Navigate to={ROUTES.signin} replace />
  );
}
export function GuestRoute() {
  const { auth } = useAuth();
  if (auth.status === 'loading' || auth.status === 'unavailable')
    return <PendingAuth />;
  return auth.status === 'authenticated' ? (
    <Navigate to={ROUTES.home} replace />
  ) : (
    <Outlet />
  );
}
