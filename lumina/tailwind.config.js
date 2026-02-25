/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      keyframes: {
        breathe: {
          '0%, 100%': { transform: 'scale(1) translateY(0)', opacity: '0.85' },
          '50%': { transform: 'scale(1.04) translateY(-4px)', opacity: '1' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        'core-pulse': {
          '0%, 100%': { boxShadow: '0 0 15px rgba(52, 211, 153, 0.6)', transform: 'scale(1)' },
          '50%': { boxShadow: '0 0 25px rgba(52, 211, 153, 1)', transform: 'scale(1.1)' },
        }
      },
      animation: {
        breathe: 'breathe 5s ease-in-out infinite',
        float: 'float 7s ease-in-out infinite',
        'core-pulse': 'core-pulse 3s ease-in-out infinite',
      }
    },
  },
  plugins: [],
}
