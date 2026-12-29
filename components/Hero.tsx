"use client";

import { useState, useSyncExternalStore } from "react";
import { getFieldStatus, onFieldStatus } from "@/lib/field-status";
import { needsTiltPermission, prefersReducedMotion, requestTilt } from "@/lib/motion-input";
import { StretchName } from "./StretchName";

const noop = () => () => {};

export function Hero({ words, intro }: { words: string[]; intro: string }) {
  const [tilt, setTilt] = useState<"ask" | "on" | "denied">("ask");
  const canAsk = useSyncExternalStore(noop, needsTiltPermission, () => false);
  const still = useSyncExternalStore(noop, prefersReducedMotion, () => false);
  const noField = useSyncExternalStore(onFieldStatus, getFieldStatus, () => "loading" as const) === "off";
  const touch = useSyncExternalStore(
    noop,
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );

  return (
    <section data-hero className="relative isolate flex min-h-[max(640px,100svh)] flex-col overflow-hidden">
      <div
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--bg)_30%,transparent_62%)] [mask-image:linear-gradient(to_bottom,#000_50%,transparent_72%)] max-md:hidden"
        aria-hidden
      />
      <div className="wrap pt-[clamp(104px,15vh,170px)]">
        <StretchName words={words} />
        <p className="mt-6 max-w-[46ch] text-[clamp(20px,1.65vw,24px)] leading-snug text-peach">{intro}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a className="btn btn-on" href="#work">
            See the projects
          </a>
          <a className="btn bg-bg/60" href="#contact">
            Get in touch
          </a>
        </div>
      </div>
      <div className="wrap mt-auto flex flex-wrap items-end justify-between gap-4 pb-6 text-base">
        {!noField && (
          <p className="max-w-[46ch] rounded-md bg-bg/80 px-3 py-2">
            Each bar is a request, as tall as the answer it needs.
            {!still && ` ${touch ? "Drag" : "Move your cursor"} across to sort them, shortest first.`}
          </p>
        )}
        {touch && !still && !noField && canAsk && tilt !== "on" && (
          <button
            type="button"
            className="btn bg-bg/80"
            onClick={async () => setTilt((await requestTilt()) ? "on" : "denied")}
          >
            {tilt === "denied" ? "Tilt is blocked, drag instead" : "Use phone tilt"}
          </button>
        )}
      </div>
    </section>
  );
}
