import { useEffect, useState } from "react";
import { chapters, person } from "../content";
import { scrollToChapter } from "./chapters";
import { EDGE } from "./type";

const city = person.city.split(",")[0];
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: person.timeZone,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const nav = chapters.filter((c) => c.id === "work" || c.id === "projects" || c.id === "contact");

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      const d = new Date();
      setNow(d);
      timer = window.setTimeout(tick, 60_000 - (d.getTime() % 60_000) + 50);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, []);
  return clock.format(now);
}

/** Fixed, transparent: the mark and name, local time, three chapter links. Labels only. */
export function Header() {
  const time = useClock();
  return (
    <header
      className={`t-label pointer-events-none fixed inset-x-0 top-0 z-50 flex items-start justify-between gap-6 bg-linear-to-b from-40% from-paper to-paper/0 pt-5 pb-10 md:pt-7 md:pb-12 ${EDGE}`}
    >
      <a
        href={`#${chapters[0].id}`}
        className="link pointer-events-auto"
        onClick={(e) => {
          e.preventDefault();
          scrollToChapter(chapters[0].id);
        }}
      >
        <img
          src="/logo.svg"
          alt=""
          width={20}
          height={20}
          className="mr-2 inline-block size-[1.9em] align-[-0.62em]"
        />
        {person.name}
      </a>
      <p className="hidden text-mute sm:block">
        {city} <time className="t-num text-ink">{time}</time>
      </p>
      <nav aria-label="Sections" className="pointer-events-auto flex gap-4 md:gap-7">
        {nav.map((c) => (
          <a
            key={c.id}
            href={`#${c.id}`}
            className="link"
            onClick={(e) => {
              e.preventDefault();
              scrollToChapter(c.id);
            }}
          >
            {c.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
