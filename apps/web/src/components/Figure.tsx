import type { PlateSpec } from "../content";
import { illustrations } from "../illustrations";
import { Plate } from "./Plate";
import { GRID, MAIN_COL } from "./type";

/**
 * A plate with its illustration looked up by id.
 * Below 640 px the drawing keeps a 600 px minimum width so its annotations stay legible, inside a
 * horizontal pan strip that bleeds to the screen edges; the page itself never scrolls sideways.
 * The plate's own caption would scroll off with it there, so it is hidden and repeated beneath.
 * `fill` makes the plate fill the screen while it is pinned (see .plate-fill in styles.css).
 */
export function Figure({ spec, fill = false }: { spec: PlateSpec; fill?: boolean }) {
  const Drawing = illustrations[spec.id];
  return (
    <div>
      <div className="max-sm:-mx-6 max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:px-6 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden">
        <div className="max-sm:w-[600px] max-sm:[&_figcaption]:hidden">
          <Plate fig={spec.fig} title={spec.title} caption={spec.caption} fill={fill}>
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

/** A plate on the page grid: under the text column, or across the full content width when `wide`. */
export function PlateRow({ spec, wide = false }: { spec: PlateSpec; wide?: boolean }) {
  if (wide) {
    return (
      <div className="plate-fill-row mt-[16vh] md:mt-[24vh]">
        <Figure spec={spec} fill />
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
