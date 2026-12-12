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

  const links = [
    { id: 'projects', label: t.nav.projects },
    { id: 'about', label: t.nav.about },
    { id: 'education', label: t.nav.education },
    { id: 'contact', label: t.nav.contact },
  ];

  const handleNavClick = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    scrollToSection(id);
  };

  return (
    <footer data-cam="deep" className="relative">
      <div className="fade-line" aria-hidden="true" />
      <div className="section-shell py-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p
              aria-hidden="true"
              className="mb-2 font-serif text-3xl italic leading-none text-shimmer md:text-4xl"
            >
              Nicolas Rivera
            </p>
            <p className="text-sm text-text-secondary">
              © {year} {t.footer.author}
            </p>
            <p className="mt-1 font-mono text-[11px] text-text-secondary/60">
              {t.footer.builtWith} {t.footer.technologies}
            </p>
          </div>

          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            {links.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(event) => handleNavClick(event, link.id)}
                className="relative text-sm text-text-secondary transition-colors duration-300 hover:text-white after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-accent-light after:transition-transform after:duration-500 after:content-[''] hover:after:scale-x-100"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => scrollToSection('inicio')}
            className="icon-btn self-start md:self-auto"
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
