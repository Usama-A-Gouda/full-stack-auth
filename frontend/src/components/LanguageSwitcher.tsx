import { useTranslation } from 'react-i18next';
export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const next = i18n.language === 'ar' ? 'en' : 'ar';
  return (
    <button
      type="button"
      className="language"
      onClick={() => void i18n.changeLanguage(next)}
      aria-label={t('switchLanguage')}
    >
      {next === 'ar' ? 'العربية' : 'English'}
    </button>
  );
}
