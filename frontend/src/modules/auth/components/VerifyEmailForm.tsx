import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { joiResolver } from '@hookform/resolvers/joi';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthLayout } from '@/components/AuthLayout';
import { Button } from '@/components/ui/Button';
import { ROUTES } from '@/constants/routes';
import {
  verifyEmailSchema,
  resendVerificationSchema,
} from '@/modules/auth/auth.schema';
import { verifyEmail, resendVerification } from '@/modules/auth/auth.service';
import type { VerifyEmailRequest } from '@/modules/auth/auth.types';
import { FormField } from '@/modules/auth/FormField';
import { GeneralError } from '@/modules/auth/GeneralError';
import { applyApiErrors, generalCode } from '@/modules/auth/form-errors';
import type { NormalizedApiError } from '@/types/api.types';
import { toApiError } from '@/services/api.service';
import { currentTime, deadlineAfter } from '@/modules/auth/resend-time';
const fields = ['email', 'otp'] as const;
function locationState(value: unknown): {
  email?: string;
  notice?: string;
  deadline?: number;
} {
  if (typeof value !== 'object' || value === null) return {};
  return {
    email:
      'email' in value && typeof value.email === 'string'
        ? value.email
        : undefined,
    notice:
      'notice' in value && typeof value.notice === 'string'
        ? value.notice
        : undefined,
    deadline:
      'deadline' in value && typeof value.deadline === 'number'
        ? value.deadline
        : undefined,
  };
}
export default function VerifyEmailForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const state = locationState(location.state);
  const [notice, setNotice] = useState(state.notice ?? '');
  const [serverError, setServerError] = useState<NormalizedApiError | null>(
    null,
  );
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState<NormalizedApiError | null>(
    null,
  );
  const [deadline, setDeadline] = useState(state.deadline ?? 0);
  const [now, setNow] = useState(currentTime());
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<VerifyEmailRequest>({
    resolver: joiResolver(verifyEmailSchema, { abortEarly: false }),
    defaultValues: { email: state.email ?? '', otp: '' },
  });
  useEffect(() => {
    if (deadline <= currentTime()) return;
    const timer = window.setInterval(() => setNow(currentTime()), 500);
    return () => window.clearInterval(timer);
  }, [deadline]);
  async function submit(values: VerifyEmailRequest) {
    setServerError(null);
    try {
      await verifyEmail(values);
      navigate(ROUTES.signin, { replace: true });
    } catch (error) {
      setServerError(applyApiErrors(error, setError, fields));
    }
  }
  async function resend() {
    if (resending || remaining > 0) return;
    const email = getValues('email');
    const result = resendVerificationSchema.validate(
      { email },
      { abortEarly: false },
    );
    if (result.error) {
      setError('email', {
        type: result.error.details[0]?.type ?? 'string.email',
      });
      return;
    }
    setResending(true);
    setResendError(null);
    setNotice('');
    try {
      await resendVerification({ email: email.trim().toLowerCase() });
      setDeadline(deadlineAfter(60));
      setNow(currentTime());
      setNotice('codeResent');
    } catch (error) {
      const normalized = toApiError(error);
      setResendError(normalized);
      if (normalized.status === 429) {
        setDeadline(deadlineAfter(normalized.retryAfter ?? 60));
        setNow(currentTime());
      }
    } finally {
      setResending(false);
    }
  }
  return (
    <AuthLayout title={t('verifyTitle')} description={t('verifyDescription')}>
      {notice && (
        <div className="notice" role="status">
          {t(notice)}
        </div>
      )}
      <form onSubmit={handleSubmit(submit)} noValidate>
        <FormField id="email" label={t('email')} error={errors.email}>
          <input
            id="email"
            type="email"
            autoComplete="email"
            dir="ltr"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'email-error' : undefined}
            {...register('email')}
          />
        </FormField>
        <FormField id="otp" label={t('otp')} error={errors.otp}>
          <input
            id="otp"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            autoComplete="one-time-code"
            dir="ltr"
            className="otp-input"
            aria-invalid={!!errors.otp}
            aria-describedby={errors.otp ? 'otp-error' : undefined}
            {...register('otp')}
          />
        </FormField>
        <GeneralError code={generalCode(serverError, fields)} />
        <Button type="submit" className="submit" disabled={isSubmitting}>
          {isSubmitting ? t('verifying') : t('verify')}
        </Button>
      </form>
      <div className="resend">
        <Button
          type="button"
          variant="secondary"
          onClick={() => void resend()}
          disabled={resending || remaining > 0}
        >
          {resending
            ? t('sending')
            : remaining > 0
              ? t('resendIn', { seconds: remaining })
              : t('resend')}
        </Button>
        <GeneralError code={generalCode(resendError, [])} />
      </div>
      <p className="auth-link">
        <Link to={ROUTES.signin}>{t('backToSignin')}</Link>
      </p>
    </AuthLayout>
  );
}
