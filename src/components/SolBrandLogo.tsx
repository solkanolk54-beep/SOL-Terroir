import React from 'react';

export const SolBrandLogo: React.FC = () => {
  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap shrink-0">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1" y="1" width="34" height="34" rx="9" fill="#123524" stroke="#C89D6C" strokeWidth="1.2" />
        {/* Coordinate grid & terraced field lines */}
        <path d="M7 23.5C12.5 21 18.5 21 29 24.5" stroke="#C89D6C" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M7 27.5C13.5 25.5 20.5 25.5 29 28.5" stroke="#1E6B43" strokeWidth="1.4" strokeLinecap="round" />
        {/* Olive leaf / bud & coordinate pin */}
        <path
          d="M18 7.5C13.8 10.2 12.2 14.5 14.3 18.2C15.5 20.2 18 21.2 18 21.2C18 21.2 20.5 20.2 21.7 18.2C23.8 14.5 22.2 10.2 18 7.5Z"
          fill="#1E6B43"
          stroke="#F6F5F0"
          strokeWidth="1.2"
        />
        <circle cx="18" cy="14.5" r="2" fill="#C89D6C" />
      </svg>
      <span dir="ltr" className="inline-flex items-baseline gap-1.5 font-latin tracking-tight text-sol-ink">
        <span className="text-lg font-extrabold text-sol-pine">SOL</span>
        <span className="text-lg font-medium text-sol-walnut">Terroir</span>
      </span>
    </span>
  );
};
