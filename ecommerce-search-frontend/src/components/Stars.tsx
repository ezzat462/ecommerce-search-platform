// نجوم التقييم كـ SVG (بتظهر على كل الأجهزة، مش حرف نصي).
export function StarIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="#F5A524"
      aria-hidden="true"
      style={{ verticalAlign: '-2px', flex: 'none' }}
    >
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

export function Stars({ value }: { value: number }) {
  const n = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <span role="img" aria-label={`${n}/5`} style={{ display: 'inline-flex', gap: 2 }}>
      {Array.from({ length: n }, (_, i) => (
        <StarIcon key={i} />
      ))}
    </span>
  );
}
