/** @type {import('tailwindcss').Config} */
export default {
  // JSON is included because blocks.json carries colour class names.
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx,json}'],
  theme: { extend: {} },
  plugins: [],
};
