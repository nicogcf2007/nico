import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Github, Linkedin } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import MagneticWrapper from '../components/MagneticWrapper';
import { MaskedWords } from '../components/SectionHeading';
import { useLanguage } from '../hooks/useLanguage';
import { useReveal } from '../hooks/useReveal';
import { spotlightMove } from '../utils/spotlight';
import { emitSignal } from '../utils/stack';

/** Una onda por botón al entrar con el cursor (no en cada movimiento dentro del grupo). */
const signalOnTarget = (e: React.MouseEvent<HTMLElement>) => {
  const link = (e.target as Element).closest('a');
  const from = e.relatedTarget instanceof Element ? e.relatedTarget.closest('a') : null;
  if (link && link !== from) emitSignal();
};

const EMAIL = 'nr7dev@gmail.com';
const WHATSAPP_NUMBER = '573165054616';
const GITHUB_URL = 'https://github.com/nicogcf2007';
const LINKEDIN_URL = 'https://www.linkedin.com/in/nicogcf2007/';
const WhatsAppIcon = FaWhatsapp as any;

const Contact: React.FC = () => {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [copied, setCopied] = useState(false);

  useReveal(sectionRef);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    []
  );

  const handleCopy = async () => {
    emitSignal();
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
        {/* Penumbra para leer sobre las ondas de señal de la escena */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-10 -z-10 mx-auto h-[640px] max-w-3xl"
          style={{ background: 'radial-gradient(closest-side, rgba(4,5,11,0.72), rgba(4,5,11,0.35) 60%, transparent)' }}
        />

        <h2
          data-reveal-words
          className="text-balance text-[clamp(3rem,9vw,8.5rem)] font-semibold leading-[0.92] tracking-[-0.04em] text-white"
        >
          <MaskedWords text={t.ui.contactHeading[0]} />
          <br />
          <MaskedWords text={t.ui.contactHeading[1]} className="font-serif italic text-shimmer pr-[0.06em]" />
        </h2>

        <div
          data-reveal
          data-reveal-delay="0.24"
          className="mt-12 flex w-full max-w-full justify-center"
          onMouseEnter={emitSignal}
          onFocus={emitSignal}
        >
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

        <div
          data-reveal
          data-reveal-delay="0.32"
          className="mt-6 flex flex-wrap items-center justify-center gap-3"
          onMouseOver={signalOnTarget}
          onFocus={emitSignal}
          onPointerDown={emitSignal}
        >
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
      </div>
    </section>
  );
};

export default Contact;
