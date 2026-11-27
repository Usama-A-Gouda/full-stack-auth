import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { joiResolver } from '@hookform/resolvers/joi';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthLayout } from '@/components/AuthLayout';
import { PasswordInput } from '@/components/PasswordInput';
import { PasswordRequirements } from '@/components/PasswordRequirements';
import { Button } from '@/components/ui/Button';
import { ROUTES } from '@/constants/routes';
import { ERROR_CODES } from '@/constants/error-codes';
import { signup } from '@/modules/auth/auth.service';
import { deadlineAfter } from '@/modules/auth/resend-time';
import { signupSchema } from '@/modules/auth/auth.schema';
import type { SignupFormValues } from '@/modules/auth/auth.types';
import { FormField } from '@/modules/auth/FormField';
import { GeneralError } from '@/modules/auth/GeneralError';
import { applyApiErrors, generalCode } from '@/modules/auth/form-errors';
import type { NormalizedApiError } from '@/types/api.types';
const fields = ['name', 'email', 'password'] as const;
export default function SignupForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<NormalizedApiError | null>(
    null,
  );
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: joiResolver(signupSchema, { abortEarly: false }),
    mode: 'onTouched',
  });
  const password = useWatch({ control, name: 'password' }) ?? '';
  async function submit(values: SignupFormValues) {
    setServerError(null);
    try {
      await signup({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      navigate(ROUTES.verifyEmail, {
        state: {
          email: values.email.trim().toLowerCase(),
          notice: 'codeSent',
          deadline: deadlineAfter(60),
        },
      });
    } catch (error) {
      const normalized = applyApiErrors(error, setError, fields);
      setServerError(normalized);
      if (
        normalized?.errors.some(
          (item) => item.code === ERROR_CODES.EMAIL_DELIVERY_FAILED,
        )
      )
        navigate(ROUTES.verifyEmail, {
          state: {
            email: values.email.trim().toLowerCase(),
            notice: 'deliveryFailed',
            deadline: deadlineAfter(60),
          },
        });
    }
  }
  return (
    <AuthLayout title={t('signupTitle')} description={t('signupDescription')}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <FormField id="name" label={t('name')} error={errors.name}>
          <input
            id="name"
            autoComplete="name"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'name-error' : undefined}
            {...register('name')}
          />
        </FormField>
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
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'password-error' : undefined}
            {...register('password')}
          />
        </FormField>
        <PasswordRequirements password={password} />
        <FormField
          id="confirmPassword"
          label={t('confirmPassword')}
          error={errors.confirmPassword}
        >
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            aria-invalid={!!errors.confirmPassword}
            aria-describedby={
              errors.confirmPassword ? 'confirmPassword-error' : undefined
            }
            {...register('confirmPassword')}
          />
        </FormField>
        <GeneralError code={generalCode(serverError, fields)} />
        <Button type="submit" className="submit" disabled={isSubmitting}>
          {isSubmitting ? t('creating') : t('signup')}
        </Button>
      </form>
      <p className="auth-link">
        {t('alreadyAccount')} <Link to={ROUTES.signin}>{t('signin')}</Link>
      </p>
    </AuthLayout>
  );
}
