/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#4A3B32',
        'ink-soft': '#7A675B',
        cream: '#FAF6EE',
        butter: '#FFF3B8',
        banana: '#FFD95A',
        'banana-deep': '#E8B828',
        peach: '#FFE1D6',
        'peach-deep': '#F7A88C',
        mint: '#D8F5E8',
        'mint-deep': '#7ACBA5',
        sky: '#D8EEFF',
        'sky-deep': '#7AB9EB',
        lavender: '#EAE0FF',
        'lavender-deep': '#A990E8',
        blush: '#FFE0EE',
        'blush-deep': '#EE92BD',
      },
      fontFamily: {
        display: ['"Fredoka"', '"Zen Maru Gothic"', '"Noto Sans TC"', 'sans-serif'],
        sans: ['"Zen Maru Gothic"', '"Noto Sans TC"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        note: '0 6px 20px -6px rgba(74, 59, 50, 0.14), 0 2px 6px rgba(74, 59, 50, 0.06)',
        'note-hover': '0 14px 28px -8px rgba(74, 59, 50, 0.2), 0 4px 10px rgba(74, 59, 50, 0.08)',
        sticker: '0 4px 0 rgba(74, 59, 50, 0.16)',
        pill: '0 2px 0 rgba(74, 59, 50, 0.1)',
      },
    },
  },
  plugins: [],
};
