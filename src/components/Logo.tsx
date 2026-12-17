import { site } from "@/lib/site";

export default function Logo({
  className = "",
  showText = true,
}: {
  className?: string;
  showText?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        aria-hidden
        className="relative flex h-9 w-9 items-center justify-center rounded-xl gradient-bg text-white shadow-lg shadow-violet-500/30"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <path d="M3 15c3 0 3-6 6-6s3 6 6 6 3-6 6-6" />
        </svg>
      </span>
      {showText && (
        <span className="gradient-text text-2xl font-extrabold tracking-tight">
          {site.name}
        </span>
      )}
    </span>
  );
}
