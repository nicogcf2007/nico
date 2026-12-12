import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Check, Copy, Github, Linkedin } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import MagneticWrapper from '../components/MagneticWrapper';
import { MaskedWords, StationChip } from '../components/SectionHeading';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { spotlightMove } from '../utils/spotlight';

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
  const haloRef = useRef<HTMLDivElement>(null);

  useReveal(sectionRef);

  // Halo de fondo que respira (escala 0.9 <-> 1.1, ciclo de 6 s)
  useEffect(() => {
    const halo = haloRef.current;
    if (!halo || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        halo,
        { scale: 0.9 },
        { scale: 1.1, duration: 3, ease: 'sine.inOut', yoyo: true, repeat: -1 }
      );
    });
    return () => ctx.revert();
  }, []);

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
    <section id="contact" data-cam="edge" ref={sectionRef} className="relative isolate section-shell pb-12 pt-28 md:pb-16 md:pt-40">
      <div className="relative flex flex-col items-center text-center">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-16 -z-10 flex justify-center">
          <div
            ref={haloRef}
            className="h-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(129,140,248,0.18),transparent)]"
            style={{ width: 'min(720px, 100vw)' }}
          />
        </div>

        <div data-reveal className="mb-5">
          <StationChip station={{ code: '05', name: t.ui.stationEdge, color: '#7dd3fc' }} />
        </div>

        <p data-reveal className="eyebrow flex items-center justify-center gap-3">
          <span className="text-accent-light">(04)</span>
          <span className="h-px w-8 bg-white/20" />
          {t.nav.contact}
        </p>

        <h2
          data-reveal-words
          className="mt-6 text-balance text-5xl font-semibold leading-[0.95] tracking-tight text-white sm:text-7xl md:text-8xl"
        >
          <MaskedWords text={t.ui.contactHeading[0]} />
          <br />
          <MaskedWords text={t.ui.contactHeading[1]} className="font-serif italic text-shimmer pr-[0.06em]" />
        </h2>

        <p
          data-reveal
          data-reveal-delay="0.16"
          className="mx-auto mt-8 max-w-xl text-lg text-text-secondary"
          style={{ textShadow: '0 1px 12px rgba(7,6,15,0.85)' }}
        >
          {t.ui.contactIntro}
        </p>

        <div data-reveal data-reveal-delay="0.24" className="mt-12 flex w-full max-w-full justify-center">
          <div
            onMouseMove={spotlightMove}
            className="spotlight glass glass-hover flex max-w-full items-center gap-2 rounded-full py-2 pl-5 pr-2 sm:gap-3 sm:pl-7"
          >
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
              className="btn btn-primary btn-glow"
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

        <div className="mt-24 w-full">
          <div data-reveal-line className="fade-line" />
          <div className="flex flex-wrap justify-between gap-6 pt-8">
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
      </div>
    </section>
  );
};

export default Contact;
