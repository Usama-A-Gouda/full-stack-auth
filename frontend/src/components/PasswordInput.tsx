import { useState, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/Button';
export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  const { t } = useTranslation();
  return (
    <div className="password-wrap">
      <input {...props} type={visible ? 'text' : 'password'} />
      <Button
        type="button"
        variant="ghost"
        className="visibility"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? t('hidePassword') : t('showPassword')}
      >
        {visible ? t('hide') : t('show')}
      </Button>
    </div>
  );
}
