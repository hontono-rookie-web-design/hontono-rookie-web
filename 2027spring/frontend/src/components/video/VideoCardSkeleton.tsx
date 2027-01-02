export default function VideoCardSkeleton() {
  return (
    <div
      className="video-card-frame w-full max-w-[250px] self-start"
      aria-hidden="true"
    >
      <div className="video-placeholder aspect-video w-full shrink-0 rounded-[5px]" />

      <div className="mt-2 shrink-0">
        <div className="flex h-[2.6em] flex-col justify-around text-base">
          <div className="video-placeholder h-4 rounded" />
          <div className="video-placeholder h-4 w-4/5 rounded" />
        </div>
        <div className="video-placeholder mt-1 h-4 w-3/5 rounded" />
      </div>
    </div>
  );
}
