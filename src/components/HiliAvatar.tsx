export default function HiliAvatar({
  size = 56,
  title = "הילי",
}: {
  size?: number;
  title?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/hili-avatar.jpg"
      alt={title}
      width={size}
      height={size}
      className="shrink-0 rounded-full object-cover"
    />
  );
}
