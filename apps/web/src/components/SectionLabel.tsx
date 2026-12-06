/** Coded section label: "03 / Work". */
export function SectionLabel({ n, children }: { n: string; children: string }) {
  return (
    <p className="t-label text-mute">
      <span className="text-accent">{n}</span>
      <span className="mx-2">/</span>
      {children}
    </p>
  );
}
