import type { CSSProperties, ReactNode } from "react";

export default function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const style: CSSProperties | undefined = delay
    ? { animationDelay: `${delay}s` }
    : undefined;

  return (
    <div
      className={className ? `reveal-in ${className}` : "reveal-in"}
      style={style}
    >
      {children}
    </div>
  );
}
