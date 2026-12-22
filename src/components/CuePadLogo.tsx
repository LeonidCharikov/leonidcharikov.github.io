export const CUEPAD_FAVICON_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512' width='64' height='64'%3E%3Crect width='512' height='512' rx='96' fill='%23111318'/%3E%3Crect x='128' y='222' width='36' height='68' rx='4' fill='%23FFFFFF'/%3E%3Crect x='184' y='182' width='36' height='148' rx='4' fill='%23FFFFFF'/%3E%3Crect x='240' y='138' width='36' height='236' rx='4' fill='%23FFFFFF'/%3E%3Crect x='296' y='170' width='36' height='172' rx='4' fill='%23FFFFFF'/%3E%3Cpolygon points='352,220 396,256 352,292' fill='%233B82F6'/%3E%3C/svg%3E";

interface CuePadLogoProps {
  className?: string;
  title?: string;
}

export function CuePadLogo({className = 'w-6 h-6', title = 'CuePad'}: CuePadLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      role="img"
      aria-label={title}
      className={`shrink-0 ${className}`}
    >
      <rect
        width="512"
        height="512"
        rx="96"
        fill="#111318"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="16"
      />
      <rect x="128" y="222" width="36" height="68" rx="4" fill="#FFFFFF" />
      <rect x="184" y="182" width="36" height="148" rx="4" fill="#FFFFFF" />
      <rect x="240" y="138" width="36" height="236" rx="4" fill="#FFFFFF" />
      <rect x="296" y="170" width="36" height="172" rx="4" fill="#FFFFFF" />
      <polygon points="352,220 396,256 352,292" fill="#3B82F6" />
    </svg>
  );
}
