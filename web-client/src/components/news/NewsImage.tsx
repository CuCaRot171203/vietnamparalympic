"use client";

import { useState } from "react";
import Image from "next/image";

export default function NewsImage({
  src,
  className,
  sizes,
  priority = false,
}: {
  src?: string | null;
  className: string;
  sizes: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (!failed && src && /\.webm(?:[?#]|$)/i.test(src)) {
    return (
      <video
        src={src}
        className={className}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
        }}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <Image
      src={
        !failed && src?.trim() ? src : "/assets/homepage/creator-lab-launch.jpg"
      }
      alt=""
      fill
      sizes={sizes}
      priority={priority}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
