"use client";

import { Bookmark } from "lucide-react";
import { useState } from "react";

/**
 * A site's icon, loaded straight from the site without sending a referrer.
 * Falls back to a bookmark icon when there is none or it fails to load.
 */
export function Favicon({ src }: { src: string | undefined }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <Bookmark className="size-3.5" aria-hidden />;
  return (
    // next/image needs every host allow-listed; site icons come from anywhere.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="size-4 rounded-sm"
      onError={() => setFailed(true)}
    />
  );
}
