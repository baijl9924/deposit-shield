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
          DEFAULT: '#F7F2E9',
          deep: '#EFE7D8',
        },
        card: '#FDFAF4',
        ink: {
          DEFAULT: '#1C1917',
          soft: '#57534E',
          faint: '#A8A29E',
        },
        persimmon: {
          DEFAULT: '#E05A2B',
          deep: '#B23F1C',
          wash: 'rgba(224, 90, 43, 0.10)',
        },
        seal: '#C93A1D',
        forest: {
          DEFAULT: '#2F6B3A',
          wash: 'rgba(47, 107, 58, 0.08)',
        },
        line: {
          DEFAULT: 'rgba(28, 25, 23, 0.14)',
          strong: 'rgba(28, 25, 23, 0.35)',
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
