import { ImageResponse } from "next/og";
import { profile } from "@/content/projects";

export const alt = profile.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const colors = ["#4a1a1c", "#8f2a27", "#e04a30", "#ff7d4f", "#ffd3b5"];

export default function Image() {
  return new ImageResponse(
    <div
      style={{ width: "100%", height: "100%", display: "flex", background: "#150c0e", color: "#f9ede6", position: "relative" }}
    >
      <div style={{ position: "absolute", left: 0, bottom: 0, display: "flex", alignItems: "flex-end", gap: 10 }}>
        {Array.from({ length: 24 }, (_, i) => (
          <div key={i} style={{ width: 40, height: 20 + (i / 23) ** 2 * 420, background: colors[Math.floor((i / 24) * 5)] }} />
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", padding: 72, width: 900 }}>
        <div style={{ fontSize: 84 }}>{profile.name}</div>
        <div style={{ fontSize: 34, color: "#ffd3b5", marginTop: 20, lineHeight: 1.35, width: 680 }}>{profile.intro}</div>
      </div>
    </div>,
    size,
  );
}
