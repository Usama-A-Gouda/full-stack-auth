import { useTranslation } from 'react-i18next';
import type { ErrorCode } from '@/constants/error-codes';
export function GeneralError({ code }: { code: ErrorCode | null }) {
  const { t } = useTranslation();
  return code ? (
    <div className="form-error" role="alert">
      {t(`errors.${code}`)}
    </div>
  ) : null;
}
