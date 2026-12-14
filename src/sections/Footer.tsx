import React from 'react';
import { ArrowUp } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';

/** Scroll suave con Lenis si está disponible; si no, scrollIntoView nativo. */
const scrollToSection = (id: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  const lenis = (window as any).lenis;
  if (lenis) {
    lenis.scrollTo(el, { duration: 1 });
  } else {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

const Footer: React.FC = () => {
  const { t } = useLanguage();
  const year = new Date().getFullYear();

  return (
    <footer data-cam="deep" className="relative">
      <div className="fade-line" aria-hidden="true" />
      <div className="section-shell py-10">
        <div className="flex items-center justify-between gap-6">
          <div>
            <p className="font-serif text-3xl italic leading-none text-white md:text-4xl">{t.ui.name}</p>
            <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.18em] text-text-secondary">
              © {year} · {t.hero.role}
            </p>
          </div>

          <button
            type="button"
            onClick={() => scrollToSection('inicio')}
            className="icon-btn shrink-0"
            aria-label={t.footer.backToTop}
          >
            <ArrowUp size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
