import React from 'react';

interface BrandSymbolProps {
  className?: string;
}

/**
 * Editorial Botanical brand symbol (open volume + botanical leaf + honey ribbon)
 * designed to stay legible from 16px chrome marks up to empty states.
 */
export const BrandSymbol: React.FC<BrandSymbolProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M3.5 6.5C3.5 5.67 4.17 5 5 5H10.5C11.33 5 12 5.67 12 6.5V18.5C11.45 17.85 10.65 17.5 9.75 17.5H5C4.17 17.5 3.5 16.83 3.5 16V6.5Z"
      fill="currentColor"
      fillOpacity="0.95"
    />
    <path
      d="M20.5 6.5C20.5 5.67 19.83 5 19 5H13.5C12.67 5 12 5.67 12 6.5V18.5C12.55 17.85 13.35 17.5 14.25 17.5H19C19.83 17.5 20.5 16.83 20.5 16V6.5Z"
      fill="currentColor"
      fillOpacity="0.72"
    />
    <path d="M10.5 17.5H13.5V21.4L12 20.3L10.5 21.4V17.5Z" fill="#E8A224" />
    <path d="M12 5C12 3.15 13.7 1.75 15.85 1.65C15.7 3.65 14.05 5 12 5Z" fill="#B6F2C9" />
  </svg>
);
