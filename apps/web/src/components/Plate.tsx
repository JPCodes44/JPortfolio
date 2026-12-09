import type { ReactNode } from "react";

/** Frame for one illustration: FIG. label, corner registration ticks, caption. */
export function Plate({
  fig,
  title,
  caption,
  children,
}: {
  fig: string;
  title: string;
  caption: string;
  children: ReactNode;
}) {
  return (
    <figure className="plate">
      <div className="t-label mb-3 flex justify-between text-mute">
        <span>
          <span className="text-accent">Fig. {fig}</span> · {title}
        </span>
      </div>
      <div className="plate-frame" data-cursor={title} data-cursor-kind={`Fig. ${fig}`}>
        {children}
        <span className="plate-tick" data-c="tl" />
        <span className="plate-tick" data-c="tr" />
        <span className="plate-tick" data-c="bl" />
        <span className="plate-tick" data-c="br" />
      </div>
      <figcaption className="mt-3 max-w-[60ch] text-[0.9em] text-mute">{caption}</figcaption>
    </figure>
  );
}
