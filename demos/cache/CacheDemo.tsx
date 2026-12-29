"use client";

import { useState } from "react";
import PlayCache from "./PlayCache";
import WatchCache from "./WatchCache";

const MODES = [
  { id: "play", label: "Play the model" },
  { id: "watch", label: "Watch four policies" },
] as const;

export default function CacheDemo() {
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("play");
  return (
    <div>
      <div role="group" aria-label="Choose a mode" className="mb-5 flex gap-5 border-b border-line">
        {MODES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
            className={`-mb-px min-h-11 cursor-pointer border-b-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach ${
              mode === id ? "border-ember text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === "play" ? <PlayCache /> : <WatchCache />}
    </div>
  );
}
