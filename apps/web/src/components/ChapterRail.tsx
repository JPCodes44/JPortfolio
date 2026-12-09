import { chapters } from "../content";
import { scrollToChapter, useCurrentChapter } from "./chapters";

/** Right-edge wayfinding: one hairline tick per chapter, the current one long and orange. */
export function ChapterRail() {
  const current = useCurrentChapter();
  return (
    <nav
      aria-label="Chapters"
      className="fixed top-1/2 right-5 z-40 hidden -translate-y-1/2 flex-col items-end md:flex xl:right-8"
    >
      {chapters.map((c, i) => {
        const on = i === current;
        return (
          <button
            key={c.id}
            type="button"
            aria-label={c.label}
            data-cursor={c.label}
            data-cursor-kind="Jump to"
            aria-current={on ? "true" : undefined}
            onClick={() => scrollToChapter(c.id)}
            className="group flex h-5 cursor-pointer items-center justify-end gap-3"
          >
            {/* The name slides up out of a mask when its chapter becomes current. */}
            <span className="block overflow-hidden">
              <span
                className={`t-label block transition-transform duration-600 ease-(--ease-ghost) ${
                  on
                    ? "translate-y-0 text-ink"
                    : "translate-y-full text-mute group-hover:translate-y-0 group-focus-visible:translate-y-0"
                }`}
              >
                {c.label}
              </span>
            </span>
            <span
              className={`block h-px transition-[width,background-color] duration-600 ease-(--ease-ghost) ${
                on ? "w-6 bg-accent" : "w-2 bg-ink/40 group-hover:bg-ink"
              }`}
            />
          </button>
        );
      })}
    </nav>
  );
}
