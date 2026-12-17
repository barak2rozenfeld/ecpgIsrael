export default function Background() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden gradient-bg-soft"
    >
      <div className="absolute -top-40 right-[-4rem] h-[26rem] w-[26rem] rounded-full bg-violet-300/50 blur-3xl animate-blob" />
      <div
        className="absolute top-40 left-[-6rem] h-[24rem] w-[24rem] rounded-full bg-sky-300/50 blur-3xl animate-blob"
        style={{ animationDelay: "-7s" }}
      />
      <div
        className="absolute bottom-[-6rem] right-1/3 h-[24rem] w-[24rem] rounded-full bg-pink-300/40 blur-3xl animate-blob"
        style={{ animationDelay: "-13s" }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-white/50 via-transparent to-white/85" />
    </div>
  );
}
