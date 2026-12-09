import type { PlateSpec } from "../content";
import { illustrations } from "../illustrations";
import { Plate } from "./Plate";
import { GRID, MAIN_COL } from "./type";

/**
 * A plate with its illustration looked up by id.
 * Below 640 px the drawing keeps a 600 px minimum width so its annotations stay legible, inside a
 * horizontal pan strip that bleeds to the screen edges; the page itself never scrolls sideways.
 * The plate's own caption would scroll off with it there, so it is hidden and repeated beneath.
 */
export function Figure({ spec }: { spec: PlateSpec }) {
  const Drawing = illustrations[spec.id];
  return (
    <div>
      <div className="max-sm:-mx-6 max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:px-6 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden">
        <div className="max-sm:w-[600px] max-sm:[&_figcaption]:hidden">
          <Plate fig={spec.fig} title={spec.title} caption={spec.caption}>
            <Drawing />
          </Plate>
        </div>
      </div>
      <p aria-hidden className="t-label mt-3 text-mute sm:hidden">
        Drag to pan
      </p>
      <p className="mt-2 text-[0.9em] text-mute sm:hidden">{spec.caption}</p>
    </div>
  );
}

/**
 * A wide plate is pinned at the viewport centre while it plays (FlowScene, from 900 px up), so the whole
 * plate has to fit on screen: its 16:10 frame is capped to the viewport height less the fixed header above
 * it, the same clearance below, and the plate's own label and caption. Without the cap the frame is taller
 * than the window on wide screens and the top of the drawing sits under the header.
 */
const WIDE_FIT = "mx-auto min-[900px]:max-w-[calc((100svh-18rem)*1.6)]";

/** A plate on the page grid: under the text column, or across the full content width when `wide`. */
export function PlateRow({ spec, wide = false }: { spec: PlateSpec; wide?: boolean }) {
  if (wide) {
    return (
      <div className={`mt-[16vh] md:mt-[24vh] ${WIDE_FIT}`}>
        <Figure spec={spec} />
      </div>
    );
  }
  return (
    <div className={`mt-[12vh] md:mt-[16vh] ${GRID}`}>
      <div className={MAIN_COL}>
        <Figure spec={spec} />
      </div>
    </div>
  );
}
