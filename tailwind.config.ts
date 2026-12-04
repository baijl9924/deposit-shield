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
          DEFAULT: '#ECEFF2',
          deep: '#E1E6EE',
        },
        card: '#FFFFFF',
        ink: {
          DEFAULT: '#161B22',
          soft: '#4B5563',
          faint: '#7B8494',
        },
        persimmon: {
          DEFAULT: '#155EEF',
          deep: '#0E47B8',
          wash: 'rgba(21, 94, 239, 0.08)',
        },
        seal: {
          DEFAULT: '#C93524',
          wash: 'rgba(201, 53, 36, 0.08)',
        },
        forest: {
          DEFAULT: '#157347',
          wash: 'rgba(21, 115, 71, 0.08)',
        },
        line: {
          DEFAULT: 'rgba(22, 27, 34, 0.12)',
          strong: 'rgba(22, 27, 34, 0.24)',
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
