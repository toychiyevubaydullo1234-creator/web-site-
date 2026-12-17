export const BRAND = 'Interactive Education';

/**
 * Logotipning belgisi. Yozuvli to'liq logotip /logo.svg faylida (kirish sahifasi, ilova ikonkasi):
 * menyu va yuqori panelda joy kichik, u yerda yozuv o'qilmaydi.
 */
export default function Logo({ size = 40 }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <circle cx="256" cy="256" r="256" fill="#fff" />
      <circle cx="256" cy="256" r="238" fill="#0e3777" />
      <path fill="#fff" transform="translate(-199.5 -57.6) scale(1.62)" d="M190.9 203.4C224.4 175.6 234.6 220.4 241 224.9C243.3 226.5 245.9 226.1 247.6 223.4C252.6 215.2 262.3 196.8 266.9 190C285.9 161.8 313.9 137.3 344.4 122.5C354.2 117.7 363.4 114.6 373.4 117.6C363 121.7 354.8 127.7 346.6 133.7C284.9 178.8 260.6 258.6 251.4 268C247.6 271.9 242.4 271 238.3 268.7C224.9 261.2 226.1 230.6 207.4 214.2C202.4 209.8 196.4 206.6 190.9 203.4Z" />
    </svg>
  );
}
