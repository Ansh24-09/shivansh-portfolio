import type { Project } from "@/content/projects";

export function Bars({ chart }: { chart: Project["chart"] }) {
  const max = Math.max(...chart.bars.map((b) => b.value));
  return (
    <figure>
      <figcaption className="mb-4 font-semibold">{chart.title}</figcaption>
      <ul className="grid gap-4">
        {chart.bars.map((b) => (
          <li key={b.label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-4 text-base">
              <span className={b.mine ? "font-semibold text-ink" : "text-muted"}>{b.label}</span>
              <span className={`display shrink-0 text-xl ${b.mine ? "text-ember" : "text-cool"}`}>{b.display}</span>
            </div>
            <div className="h-3 bg-line/60">
              <div
                className={`fill-in h-full ${b.mine ? "bg-ember" : "bg-cool"}`}
                style={{ width: `${Math.max(1, (b.value / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[15px] text-muted">{chart.note}</p>
    </figure>
  );
}
