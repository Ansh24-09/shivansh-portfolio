"use client";

import { motion } from "motion/react";
import Image from "next/image";
import photo from "@/public/about/shivansh.jpg";
import { useTilt } from "./TiltCard";

/** The About photo. It leans toward the cursor like the project cards do. */
export function Portrait() {
  const tilt = useTilt(10);
  return (
    <motion.div {...tilt} className="w-full max-w-[440px] overflow-hidden rounded-xl bg-panel">
      <Image
        src={photo}
        alt="Shivansh on a hillside road in evening light, wearing a grey jacket over a dark hoodie"
        placeholder="blur"
        sizes="(min-width: 768px) 40vw, 440px"
        className="h-auto w-full"
      />
    </motion.div>
  );
}
