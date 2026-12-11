// tailwind.config.js
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx,astro}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'ui-serif', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        'ink': '#07060f',             // fondo base del sistema
        'background': '#0b0a16',
        'surface': '#1a1930',
        'border': '#2b2a45',
        'text-primary': '#F3F4F6',
        'text-secondary': '#A7A9BE',
        'accent': '#6366F1',
        'accent-hover': '#4F46E5',
        'accent-light': '#A5B4FC',
        'border-accent': '#818CF8',
        'star': '#FFB45F',            // ámbar de las estrellas del fondo
      },
    },
  },
  plugins: [],
};
