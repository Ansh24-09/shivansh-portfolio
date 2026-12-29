import type { ComponentType } from "react";
import type { Project } from "@/content/projects";
import { CacheDemo } from "@/demos/cache";
import { FraudDemo } from "@/demos/fraud";
import { SchedulingDemo } from "@/demos/scheduling";
import { SqlDemo } from "@/demos/sql";

const demos: Record<Project["slug"], { title: string; Component: ComponentType }> = {
  predserve: { title: "Try it: two ways to run the same queue", Component: SchedulingDemo },
  "fraud-scoring-gateway": { title: "Try it: send a payment through", Component: FraudDemo },
  "sql-regression-detector": { title: "Try it: drop an index", Component: SqlDemo },
  "learned-cache-sim": { title: "Try it: beat the model at running a cache", Component: CacheDemo },
};

export function Demo({ slug }: { slug: Project["slug"] }) {
  const { title, Component } = demos[slug];
  return (
    <section aria-label={title} className="rounded-xl bg-panel p-[clamp(16px,2.4vw,32px)]">
      <h3 className="mb-5 text-xl font-semibold">{title}</h3>
      <Component />
    </section>
  );
}
