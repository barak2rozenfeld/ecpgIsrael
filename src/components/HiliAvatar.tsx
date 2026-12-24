export default function HiliAvatar({
  size = 56,
  title = "הילי",
}: {
  size?: number;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={title}
      className="shrink-0"
    >
      <circle cx="32" cy="32" r="32" fill="#6d28d9" />
      <circle cx="32" cy="32" r="28" fill="#ede9fe" />
      <circle cx="32" cy="27" r="12" fill="#f5d0b5" />
      <path
        d="M18 50c2.8-8 9-12 14-12s11.2 4 14 12"
        fill="#7c3aed"
      />
      <path
        d="M20 24c1.5-8 8-13 12-13s10.5 5 12 13c-3-2-7-3-12-3s-9 1-12 3Z"
        fill="#4c1d95"
      />
      <circle cx="27.5" cy="27" r="1.6" fill="#1e1b4b" />
      <circle cx="36.5" cy="27" r="1.6" fill="#1e1b4b" />
      <path
        d="M28 32.5c1.4 1.6 6.6 1.6 8 0"
        fill="none"
        stroke="#9a3412"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
