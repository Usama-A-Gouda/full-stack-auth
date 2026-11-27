import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthProvider } from '@/modules/auth/AuthContext';
import { GuestRoute, ProtectedRoute } from '@/routes/AuthRoutes';
import { ROUTES } from '@/constants/routes';
const HomePage = lazy(() => import('@/pages/HomePage'));
const SigninPage = lazy(() => import('@/pages/SigninPage'));
const SignupPage = lazy(() => import('@/pages/SignupPage'));
const VerifyEmailPage = lazy(() => import('@/pages/VerifyEmailPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
function RouteLoading() {
  const { t } = useTranslation();
  return (
    <main className="center" role="status">
      {t('checkingSession')}
    </main>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<RouteLoading />}>
          <Routes>
            <Route element={<GuestRoute />}>
              <Route path={ROUTES.signin} element={<SigninPage />} />
              <Route path={ROUTES.signup} element={<SignupPage />} />
              <Route path={ROUTES.verifyEmail} element={<VerifyEmailPage />} />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route path={ROUTES.home} element={<HomePage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
