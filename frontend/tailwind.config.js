/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html','./src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: { 50:'#EEF2FF',100:'#E0E7FF',200:'#C7D2FE',300:'#A5B4FC',400:'#818CF8',500:'#4F46E5',600:'#4338CA',700:'#3730A3',800:'#312E81',900:'#1e1b4b' },
        accent:{ 50:'#ECFEFF',400:'#22D3EE',500:'#06B6D4',600:'#0891B2' },
        surf: { light:'#F5F7FF', dark:'#0F1526' },
        card: { light:'#FFFFFF', dark:'#161D35' },
        ink:  { 100:'#F1F5FF',200:'#C7D0F0',300:'#9BA8CC',400:'#5B6490',500:'#3D4663',600:'#1E2544',DEFAULT:'#0A0F1E' },
      },
      fontFamily: {
        sans:    ['Inter','system-ui','sans-serif'],
        display: ['Syne','system-ui','sans-serif'],
      },
      boxShadow: {
        card:   '0 1px 3px rgba(10,15,30,0.06)',
        hover:  '0 8px 30px rgba(79,70,229,0.13)',
        glow:   '0 0 0 3px rgba(79,70,229,0.15)',
        hero:   '0 24px 64px rgba(10,15,30,0.32)',
      },
      animation: {
        'fade-up':  'fadeUp .4s ease both',
        'fade-in':  'fadeIn .3s ease both',
        'scale-in': 'scaleIn .25s ease both',
        'slide-r':  'slideR .35s ease both',
        'pulse-dot':'pulseDot 2s infinite',
      },
      keyframes: {
        fadeUp:   { from:{opacity:'0',transform:'translateY(16px)'},   to:{opacity:'1',transform:'translateY(0)'} },
        fadeIn:   { from:{opacity:'0'},                                 to:{opacity:'1'} },
        scaleIn:  { from:{opacity:'0',transform:'scale(.94)'},          to:{opacity:'1',transform:'scale(1)'} },
        slideR:   { from:{opacity:'0',transform:'translateX(-14px)'},   to:{opacity:'1',transform:'translateX(0)'} },
        pulseDot: { '0%,100%':{opacity:'1'},'50%':{opacity:'.4'} },
      },
    },
  },
  plugins: [],
};
