import React from 'react';
import { motion } from 'framer-motion';
import { Layers } from 'lucide-react';
import MagneticWrapper from './MagneticWrapper';

interface SkillCardProps {
  title: string;
  skills: readonly string[];
  icon?: React.ReactNode;
  className?: string;
}

const SkillCard: React.FC<SkillCardProps> = ({ title, skills, icon, className }) => {

  return (
    <MagneticWrapper className={`h-full ${className ?? ''}`}>
      <motion.div
        className="skill-hex-card group relative flex h-full min-h-[280px] flex-col items-center justify-center overflow-hidden border border-border/60 bg-surface/35 px-6 py-8 text-center shadow-md transition-all duration-500 hover:border-accent-light/80 hover:shadow-[0_0_36px_rgba(129,140,248,0.28)]"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(129,140,248,0.22),transparent_45%)] opacity-70" />
        <div className="relative z-10 mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-accent-light/40 bg-background/45 text-accent-light shadow-[0_0_24px_rgba(129,140,248,0.22)]">
          {icon ? icon : <Layers size={22} />}
        </div>
        <h4 className="relative z-10 mb-4 text-lg font-semibold tracking-wide text-text-primary">{title}</h4>

        <div className="relative z-10 flex flex-wrap justify-center gap-1.5">
          {skills.map((skill) => (
            <motion.span
              key={skill}
              className="inline-block whitespace-nowrap rounded-full border border-border/70 bg-background/35 px-3 py-1 text-xs text-text-secondary transition-colors duration-200 hover:border-accent-light/50 hover:text-accent-light"
            >
              {skill}
            </motion.span>
          ))}
        </div>
      </motion.div>
    </MagneticWrapper>
  );
};

export default SkillCard;
