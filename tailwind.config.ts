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
        alipay: {
          50: '#eef6ff',
          100: '#d9ebff',
          500: '#1677ff',
          600: '#0958d9',
          700: '#003eb3',
        },
        shield: {
          danger: '#e11d48',
          warn: '#d97706',
          safe: '#059669',
        },
      },
    },
  },
  plugins: [],
};

export default config;
