import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { joiResolver } from '@hookform/resolvers/joi';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthLayout } from '@/components/AuthLayout';
import { PasswordInput } from '@/components/PasswordInput';
import { Button } from '@/components/ui/Button';
import { ROUTES } from '@/constants/routes';
import { ERROR_CODES } from '@/constants/error-codes';
import { signinSchema } from '@/modules/auth/auth.schema';
import type { SigninRequest } from '@/modules/auth/auth.types';
import { useAuth } from '@/modules/auth/auth-context';
import { FormField } from '@/modules/auth/FormField';
import { GeneralError } from '@/modules/auth/GeneralError';
import { applyApiErrors, generalCode } from '@/modules/auth/form-errors';
import type { NormalizedApiError } from '@/types/api.types';
const fields = ['email', 'password'] as const;
export default function SigninForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [serverError, setServerError] = useState<NormalizedApiError | null>(
    null,
  );
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SigninRequest>({
    resolver: joiResolver(signinSchema, { abortEarly: false }),
  });
  async function submit(values: SigninRequest) {
    setServerError(null);
    try {
      await signIn(values);
      navigate(ROUTES.home, { replace: true });
    } catch (error) {
      setServerError(applyApiErrors(error, setError, fields));
    }
  }
  const unverified = serverError?.errors.some(
    (item) => item.code === ERROR_CODES.EMAIL_NOT_VERIFIED,
  );
  return (
    <AuthLayout title={t('signinTitle')} description={t('signinDescription')}>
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
        <FormField id="password" label={t('password')} error={errors.password}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'password-error' : undefined}
            {...register('password')}
          />
        </FormField>
        <GeneralError code={generalCode(serverError, fields)} />
        {unverified && (
          <Link
            className="inline-action"
            to={ROUTES.verifyEmail}
            state={{
              email: getValues('email').trim().toLowerCase(),
              notice: 'unverified',
            }}
          >
            {t('continueVerification')}
          </Link>
        )}
        <Button type="submit" className="submit" disabled={isSubmitting}>
          {isSubmitting ? t('signingIn') : t('signin')}
        </Button>
      </form>
      <p className="auth-link">
        {t('noAccount')} <Link to={ROUTES.signup}>{t('signup')}</Link>
      </p>
    </AuthLayout>
  );
}
