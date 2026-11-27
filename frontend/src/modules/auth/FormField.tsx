import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { fieldCode } from './form-errors';
export function FormField({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: { type?: string; message?: string };
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {t(`errors.${fieldCode(error.type ?? '', error.message ?? '', id)}`)}
        </p>
      )}
    </div>
  );
}
