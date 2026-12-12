'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import gsap from 'gsap';
import { getImagePath } from '../utils/imagePaths';

interface OptimizedImageProps {
  src: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  priority?: boolean;
  quality?: number;
  placeholder?: string;
  onClick?: () => void;
  title?: string;
}

const OptimizedImage: React.FC<OptimizedImageProps> = ({
  src,
  alt,
  className = '',
  width,
  height,
  priority = false,
  quality = 75,
  placeholder = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjMWExYTFhIi8+CjxwYXRoIGQ9Ik0yMCAzMEM4Ljk1NDMgMzAgMCAyMS4wNDU3IDAgMTBTOC45NTQzIDAgMjAgMFMzMCA4Ljk1NDMgMzAgMjBTMjEuMDQ1NyAzMCAyMCAzMFoiIGZpbGw9IiM0YjViNjgiLz4KPHN2Zz4=',
  onClick,
  title
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isError, setIsError] = useState(false);
  const [isInView, setIsInView] = useState(priority);
  const imgRef = useRef<HTMLImageElement>(null);
  const imageElementRef = useRef<HTMLImageElement>(null);

  // Intersection Observer para lazy loading
  useEffect(() => {
    if (priority || !imgRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: '50px'
      }
    );

    observer.observe(imgRef.current);

    return () => observer.disconnect();
  }, [priority]);

  const handleLoad = useCallback(() => {
    setIsLoaded(true);
    requestAnimationFrame(() => {
      if (!imageElementRef.current) return;
      gsap.fromTo(
        imageElementRef.current,
        {
          opacity: 0,
          clipPath: 'inset(48% 48% 48% 48%)',
          filter: 'blur(10px) saturate(0)',
          scale: 1.03,
        },
        {
          opacity: 1,
          clipPath: 'inset(0% 0% 0% 0%)',
          filter: 'blur(0px) saturate(1)',
          scale: 1,
          duration: 0.8,
          ease: 'power3.out',
          // Al terminar, quita filter/clip-path: dejarlos fijos mantiene un filtro y una máscara por imagen para siempre.
          clearProps: 'filter,clipPath',
        }
      );
    });
  }, []);

  const handleError = useCallback(() => {
    setIsError(true);
    setIsLoaded(true);
  }, []);

  const imageSrc = getImagePath(src);

  return (
    <div 
      ref={imgRef}
      className={`relative overflow-hidden bg-gray-900 ${className}`}
      style={{ width, height }}
      onClick={onClick}
      title={title}
    >
      {/* Placeholder mientras carga */}
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center">
          <img
            src={placeholder}
            alt=""
            className="w-full h-full object-cover opacity-20"
            aria-hidden="true"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-gray-800 to-gray-900 animate-pulse" />
        </div>
      )}

      {/* Imagen principal */}
      {(isInView || priority) && (
        <img
          ref={imageElementRef}
          src={isError ? placeholder : imageSrc}
          alt={alt}
          className={`w-full h-full object-cover ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          }`}
          onLoad={handleLoad}
          onError={handleError}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
      )}

      {/* Overlay de carga */}
      {!isLoaded && !isError && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-gray-600 border-t-purple-500 rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
};

export default OptimizedImage; 
