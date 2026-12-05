import * as React from "react";

interface LogoProps {
  className?: string;
}

/**
 * Official Telegram Paper Plane mark (brand blue #26A5E4).
 * Uses canonical Telegram vector geometry without distortion.
 */
export function TelegramOfficialLogo({ className = "h-8 w-8" }: LogoProps) {
  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Telegram Official Logo"
      role="img"
    >
      <defs>
        <linearGradient
          id="tg-brand-grad"
          x1="120"
          y1="0"
          x2="120"
          y2="240"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#37AEE2" />
          <stop offset="100%" stopColor="#1E96C8" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="120" fill="url(#tg-brand-grad)" />
      <path
        d="M98 175C94.1124 175 94.773 173.532 93.4322 169.83L82 132.206L170 80"
        fill="#C8DAEA"
      />
      <path
        d="M98 175C101 175 102.325 173.628 104 172L120 156.442L100.042 144.407"
        fill="#A9C9DD"
      />
      <path
        d="M100.04 144.41L148.4 180.139C153.919 183.184 157.901 181.608 159.276 175.016L178.961 82.2524C180.976 74.1726 175.881 70.5067 170.605 72.902L55.0135 117.476C47.1239 120.64 47.1699 125.042 53.5754 127.003L83.2377 136.262L151.908 92.9369C155.15 90.9708 158.125 92.0277 155.683 94.1945"
        fill="#FFFFFF"
      />
    </svg>
  );
}

/**
 * Official OpenAI Blossom mark (canonical 6-petal hexagonal knot).
 */
export function OpenAIOfficialLogo({ className = "h-8 w-8" }: LogoProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="OpenAI Official Logo"
      role="img"
    >
      <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
    </svg>
  );
}

/**
 * Official WhatsApp Cloud API green emblem.
 */
export function WhatsAppOfficialLogo({ className = "h-8 w-8" }: LogoProps) {
  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="WhatsApp Official Logo"
      role="img"
    >
      <circle cx="120" cy="120" r="120" fill="#25D366" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M174.6 65.2C160 50.6 140.6 42.5 120 42.5C77.3 42.5 42.5 77.3 42.5 120C42.5 133.7 46.1 147 52.9 158.8L41.8 199.2L83.2 188.3C94.5 194.5 107.1 197.7 120 197.7C162.7 197.7 197.5 162.9 197.5 120.2C197.5 99.5 189.3 79.9 174.6 65.2ZM120 184.6C108.4 184.6 97.1 181.5 87.2 175.6L84.8 174.2L60.2 180.7L66.8 156.7L65.3 154.2C58.9 144 55.5 132.2 55.5 120C55.5 84.5 84.5 55.5 120 55.5C137.2 55.5 153.4 62.2 165.6 74.4C177.8 86.6 184.5 102.8 184.5 120.1C184.5 155.6 155.5 184.6 120 184.6ZM155.4 136.3C153.5 135.3 144 130.7 142.2 130C140.4 129.3 139.1 129 137.8 131C136.5 132.9 132.8 137.3 131.6 138.6C130.5 139.9 129.3 140.1 127.4 139.1C125.5 138.1 119.2 136.1 111.8 129.5C106 124.3 102.1 117.9 101 116C99.9 114.1 100.9 113 101.8 112.1C102.7 111.2 103.8 109.8 104.7 108.7C105.7 107.5 106 106.7 106.7 105.4C107.3 104.1 107 103 106.5 102C106 101 102.1 91.5 100.5 87.6C98.9 83.8 97.3 84.3 96.1 84.3C95 84.2 93.7 84.2 92.4 84.2C91.1 84.2 89 84.7 87.2 86.6C85.4 88.6 80.4 93.2 80.4 102.7C80.4 112.2 87.4 121.4 88.3 122.7C89.3 124 102 143.6 121.5 152C126.1 154 129.8 155.2 132.6 156.1C137.3 157.6 141.5 157.4 144.9 156.9C148.6 156.3 156.4 152.2 158 147.7C159.6 143.2 159.6 139.3 159.1 138.5C158.6 137.7 157.3 137.2 155.4 136.3Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

/**
 * NexaDesk AI official ribbon-N chat-bubble brand emblem
 * (Cyan -> Telegram Blue -> Indigo -> Electric Violet with 3 white chat dots).
 */
export function BrandMark({ className = "h-8 w-8" }: LogoProps) {
  const uid = React.useId();
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="NexaDesk AI Logo"
      role="img"
    >
      <defs>
        <linearGradient
          id={`${uid}-left`}
          x1="16"
          y1="20"
          x2="46"
          y2="104"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#6CE5FF" />
          <stop offset="48%" stopColor="#1E96FC" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient
          id={`${uid}-diag`}
          x1="28"
          y1="22"
          x2="104"
          y2="86"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#70E8FF" />
          <stop offset="42%" stopColor="#3B82F6" />
          <stop offset="78%" stopColor="#4338CA" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
        <linearGradient
          id={`${uid}-right`}
          x1="86"
          y1="16"
          x2="104"
          y2="96"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="50%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#C084FC" />
        </linearGradient>
        <linearGradient
          id={`${uid}-bottom`}
          x1="34"
          y1="96"
          x2="106"
          y2="76"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="50%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#D946EF" />
        </linearGradient>
      </defs>

      <path
        d="M84 26C84 18.8 92.6 15.6 98.4 19.8C103.2 23.3 106 28.9 106 35.1V82.5C106 94.5 96.8 102 85.2 102H43.5C37.2 102 32.8 103.6 29.2 106.2C31.8 100.5 37.8 95.8 46.8 94.6L84 89.2V26Z"
        fill={`url(#${uid}-right)`}
      />
      <path
        d="M106 78.5C106 92.5 96.4 102 82.8 102H44.5C37.8 102 32.5 103.8 29.2 106.2C32.5 98.8 39.2 94.2 48.2 93.2L89.5 87.8C97.8 86.7 104 83.2 106 78.5Z"
        fill={`url(#${uid}-bottom)`}
      />
      <path
        d="M32.4 26.2C35.2 19.6 42.6 18.4 48.4 22.6L48.4 46.2L35.4 89.4C33.4 96.1 28.4 101.6 21.8 104.2L14 107.2L29.6 32.4C30.2 29.8 31.1 27.9 32.4 26.2Z"
        fill={`url(#${uid}-left)`}
      />
      <path
        d="M31.6 31.2C33.8 21.2 44.6 16.8 53.2 22.8L101.4 56.6C106.4 60.1 107.4 67.2 103.8 72.1C100.2 77 93.2 78.1 88.2 74.5L46.4 44.6C40.4 40.3 33.4 41.2 29.4 46.2L31.6 31.2Z"
        fill={`url(#${uid}-diag)`}
      />
      <path
        d="M84 61.5L96.5 70.5C99.5 72.6 102.4 72.4 104.2 70.8C101.4 76.2 94.4 78.2 88.2 74.5L84 71.5V61.5Z"
        fill="#0F172A"
        fillOpacity="0.35"
      />
      <circle cx="49" cy="79" r="3.4" fill="#FFFFFF" />
      <circle cx="60" cy="79" r="3.4" fill="#FFFFFF" />
      <circle cx="71" cy="79" r="3.4" fill="#FFFFFF" />
    </svg>
  );
}
