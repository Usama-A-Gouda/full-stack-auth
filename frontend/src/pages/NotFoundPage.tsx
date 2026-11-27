import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthLayout } from '@/components/AuthLayout';
import { ROUTES } from '@/constants/routes';
export default function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <AuthLayout title="404" description={t('notFound')}>
      <Link className="inline-action" to={ROUTES.home}>
        {t('goHome')}
      </Link>
    </AuthLayout>
  );
}
