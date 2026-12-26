"use client";

import { useState } from "react";
import type { Project } from "@/content/projects";

type Slug = Project["slug"];
type Props = {
  skills: { group: string; items: { name: string; usedIn: Slug[] }[] }[];
  projects: { slug: Slug; name: string }[];
};

/** Pick a project and the skills it used light up. */
export function Skills({ skills, projects }: Props) {
  const [picked, setPicked] = useState<Slug | null>(null);
  return (
    <div>
      <div className="flex flex-wrap gap-3" role="group" aria-label="Highlight the skills used in a project">
        {projects.map((p) => (
          <button
            key={p.slug}
            type="button"
            aria-pressed={picked === p.slug}
            className={`btn ${picked === p.slug ? "btn-on" : ""}`}
            onClick={() => setPicked(picked === p.slug ? null : p.slug)}
          >
            {p.name}
          </button>
        ))}
      </div>
      <dl className="mt-10 grid gap-8">
        {skills.map((g) => (
          <div key={g.group} className="grid gap-2 border-t border-line pt-5 md:grid-cols-[200px_minmax(0,1fr)]">
            <dt className="text-muted">{g.group}</dt>
            <dd>
              <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[clamp(19px,1.8vw,25px)] font-medium">
                {g.items.map((s) => {
                  const used = picked !== null && s.usedIn.includes(picked);
                  return (
                    <li
                      key={s.name}
                      className={`border-b-2 transition-colors duration-300 motion-reduce:transition-none ${
                        used ? "border-ember text-ember" : picked ? "border-transparent text-muted" : "border-transparent"
                      }`}
                    >
                      {s.name}
                      {used && <span className="sr-only"> (used here)</span>}
                    </li>
                  );
                })}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
