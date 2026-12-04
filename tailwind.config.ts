import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#EBE7DF',
          deep: '#E0DAD0',
        },
        card: '#FDFCFA',
        ink: {
          DEFAULT: '#1C1917',
          soft: '#524D47',
          faint: '#857E76',
        },
        persimmon: {
          DEFAULT: '#1F4E5F',
          deep: '#153A48',
          wash: 'rgba(31, 78, 95, 0.08)',
        },
        seal: {
          DEFAULT: '#C43723',
          wash: 'rgba(196, 55, 35, 0.08)',
        },
        forest: {
          DEFAULT: '#2A6B46',
          wash: 'rgba(42, 107, 70, 0.08)',
        },
        line: {
          DEFAULT: 'rgba(28, 25, 23, 0.13)',
          strong: 'rgba(28, 25, 23, 0.28)',
        },
      },
      fontFamily: {
        serif: ['"Noto Serif SC"', '"Songti SC"', '"STZhongsong"', 'Georgia', 'serif'],
        sans: [
          '"Noto Sans SC"',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        mono: ['"IBM Plex Mono"', '"SFMono-Regular"', 'ui-monospace', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
