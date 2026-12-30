/** A styled, native HTML5 video player, used for the marketing, registration and usage videos. */
export default function VideoShowcase({
  src,
  title,
  description,
  className,
}: {
  src: string;
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <figure
      className={`overflow-hidden rounded-[2rem] border border-white/80 bg-white/90 shadow-2xl shadow-violet-900/10 backdrop-blur ${className ?? ""}`}
    >
      <video
        className="aspect-video w-full bg-slate-900"
        controls
        preload="metadata"
        playsInline
      >
        <source src={src} type="video/mp4" />
        הדפדפן הזה לא תומך בהצגת וידאו. אפשר לפתוח את הקישור ישירות: {src}
      </video>
      {(title || description) && (
        <figcaption className="px-6 py-5 text-center">
          {title ? (
            <p className="text-lg font-bold text-slate-900">{title}</p>
          ) : null}
          {description ? (
            <p className="mt-1 text-sm leading-6 text-slate-700">{description}</p>
          ) : null}
        </figcaption>
      )}
    </figure>
  );
}
