import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Github, Linkedin } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import MagneticWrapper from '../components/MagneticWrapper';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';

const EMAIL = 'nr7dev@gmail.com';
const WHATSAPP_NUMBER = '573165054616';
const GITHUB_URL = 'https://github.com/nicogcf2007';
const LINKEDIN_URL = 'https://www.linkedin.com/in/nicogcf2007/';
const WhatsAppIcon = FaWhatsapp as any;

const Contact: React.FC = () => {
  const { t, language } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [localTime, setLocalTime] = useState('');

  useReveal(sectionRef);

  // Hora de Bogotá, actualizada cada 30 s (vacía en SSR para evitar desajustes de hidratación)
  useEffect(() => {
    const formatter = new Intl.DateTimeFormat(language, {
      timeZone: 'America/Bogota',
      hour: '2-digit',
      minute: '2-digit',
    });
    const update = () => setLocalTime(formatter.format(new Date()));
    update();
    const id = window.setInterval(update, 30000);
    return () => window.clearInterval(id);
  }, [language]);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    []
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(t.contact.whatsappMessage)}`;

  return (
    <section id="contact" ref={sectionRef} className="relative section-shell pb-12 pt-28 md:pb-16 md:pt-40">
      <div className="flex flex-col items-center text-center">
        <p data-reveal className="eyebrow flex items-center justify-center gap-3">
          <span className="text-accent-light">(04)</span>
          <span className="h-px w-8 bg-white/20" />
          {t.nav.contact}
        </p>

        <h2
          data-reveal
          data-reveal-delay="0.08"
          className="mt-6 text-balance text-5xl font-semibold leading-[0.95] tracking-tight text-white sm:text-7xl md:text-8xl"
        >
          {t.ui.contactHeading[0]}
          <br />
          <span className="accent-serif">{t.ui.contactHeading[1]}</span>
        </h2>

        <p data-reveal data-reveal-delay="0.16" className="mx-auto mt-8 max-w-xl text-lg text-text-secondary">
          {t.ui.contactIntro}
        </p>

        <div data-reveal data-reveal-delay="0.24" className="mt-12 flex w-full max-w-full justify-center">
          <div className="glass glass-hover flex max-w-full items-center gap-2 rounded-full py-2 pl-5 pr-2 sm:gap-3 sm:pl-7">
            <a
              href={`mailto:${EMAIL}`}
              className="min-w-0 break-all font-mono text-sm text-white transition-colors hover:text-accent-light sm:text-xl"
            >
              {EMAIL}
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="chip shrink-0 cursor-pointer transition-colors hover:border-white/25 hover:text-white"
            >
              {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
              {copied ? t.ui.copied : t.ui.copyEmail}
            </button>
          </div>
        </div>

        <div data-reveal data-reveal-delay="0.32" className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <MagneticWrapper strength={10}>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              <WhatsAppIcon size={18} aria-hidden="true" />
              WhatsApp
            </a>
          </MagneticWrapper>
          <MagneticWrapper strength={10}>
            <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
              <Linkedin size={18} aria-hidden="true" />
              LinkedIn
            </a>
          </MagneticWrapper>
          <MagneticWrapper strength={10}>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
              <Github size={18} aria-hidden="true" />
              GitHub
            </a>
          </MagneticWrapper>
        </div>

        <div className="mt-24 flex w-full flex-wrap justify-between gap-6 border-t border-white/[0.08] pt-8">
          <p className="eyebrow">{t.ui.location}</p>
          <p className="eyebrow tabular-nums">
            {t.ui.localTime}: {localTime || '--:--'}
          </p>
          <p className="eyebrow">
            Email:{' '}
            <a
              href={`mailto:${EMAIL}`}
              className="normal-case tracking-normal text-text-primary transition-colors hover:text-accent-light"
            >
              {EMAIL}
            </a>
          </p>
        </div>
      </div>
    </section>
  );
};

export default Contact;
