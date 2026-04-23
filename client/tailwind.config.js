/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'defence': {
          '50': '#f0f4f1',
          '100': '#dce7e1',
          '200': '#bccfc5',
          '300': '#94b0a2',
          '400': '#729083',
          '500': '#577468',
          '600': '#445b52',
          '700': '#384a44',
          '800': '#2f3d38',
          '900': '#293330',
          '950': '#161d1b',
        },
        'neon': {
          'green': '#00ff41',
          'cyan': '#00f3ff',
          'amber': '#ffb000',
        }
      },
      fontFamily: {
        'mono': ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      backgroundImage: {
        'grid-pattern': "radial-gradient(circle, rgba(255,255,255,0.05) 1px, transparent 1px)",
      }
    },
  },
  plugins: [],
}
