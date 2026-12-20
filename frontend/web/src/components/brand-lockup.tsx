export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 48 48" fill="none" focusable="false">
        <path
          d="M9.5 35.7c3.7-9.8 6.8-20.8 11.8-24.8a4.3 4.3 0 0 1 5.4 0c5 4 8.1 15 11.8 24.8a2.5 2.5 0 0 1-4.7 1.8C30.5 29 27.5 19 24 15.8 20.5 19 17.5 29 14.2 37.5a2.5 2.5 0 0 1-4.7-1.8Z"
          fill="#125C52"
        />
        <path d="M16.5 28.6c4.9 5.1 10.1 5.1 15 0" stroke="#328A76" strokeWidth="3.2" strokeLinecap="round" />
        <path d="m36.3 7.5 1.1 3.1 3.1 1.1-3.1 1.1-1.1 3.1-1.1-3.1-3.1-1.1 3.1-1.1 1.1-3.1Z" fill="#B48545" />
      </svg>
    </span>
  );
}

export function BrandLockup({ inverse = false, compact = false }: { inverse?: boolean; compact?: boolean }) {
  return (
    <span className={`brand-lockup${inverse ? " brand-lockup-inverse" : ""}${compact ? " brand-lockup-compact" : ""}`}>
      <BrandMark />
      <span className="brand-wordmark">
        <span className="brand-name">AN TÂM</span>
        <span className="brand-description">NHA KHOA</span>
      </span>
    </span>
  );
}
