import React from 'react';
import { useMagneticHover } from '../hooks/useMagneticHover';

interface MagneticWrapperProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

const MagneticWrapper: React.FC<MagneticWrapperProps> = ({ children, className = '', strength = 15 }) => {
  const { ref, style } = useMagneticHover<HTMLDivElement>({ strength });

  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  );
};

export default MagneticWrapper;
