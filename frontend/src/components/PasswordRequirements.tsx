import { useTranslation } from 'react-i18next';
export function PasswordRequirements({ password }: { password: string }) {
  const { t } = useTranslation();
  const requirements = [
    ['passwordLength', password.length >= 8 && password.length <= 128],
    ['passwordLetter', /[A-Za-z]/.test(password)],
    ['passwordNumber', /[0-9]/.test(password)],
    ['passwordSpecial', /[!-/:-@[-`{-~]/.test(password)],
  ] as const;
  return (
    <ul className="requirements" aria-label={t('passwordRequirements')}>
      {requirements.map(([key, valid]) => (
        <li key={key} className={valid ? 'met' : ''}>
          {valid ? '✓' : '○'} {t(key)}
        </li>
      ))}
    </ul>
  );
}
