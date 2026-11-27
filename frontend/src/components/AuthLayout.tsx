import type { ReactNode } from 'react';
import { LanguageSwitcher } from './LanguageSwitcher';
export function AuthLayout({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-shell">
      <div className="topbar">
        <span className="brand">
          Auth<span className="brand-dot">.</span>
        </span>
        <LanguageSwitcher />
      </div>
      <section className="auth-card">
        <div className="heading">
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {children}
      </section>
    </main>
  );
}
