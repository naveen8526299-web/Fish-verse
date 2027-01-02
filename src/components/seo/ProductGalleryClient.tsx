"use client";

import { useState } from "react";
import Image from "next/image";
import { isApiMediaUrl } from "@/lib/marketplace-types";

export interface GalleryImageItem {
  url: string;
  alt: string;
}

export function ProductGalleryClient({ images }: { images: GalleryImageItem[] }) {
  const safeImages = images.length > 0 ? images : [{ url: "/images/seer-fish.webp", alt: "Product photo" }];
  const [activeIdx, setActiveIdx] = useState(0);
  const current = safeImages[activeIdx % safeImages.length];

  return (
    <div className="space-y-3">
      <div className="relative h-64 sm:h-80 w-full overflow-hidden rounded-2xl bg-[#E7EFE9]/50 ring-1 ring-[#DCE3DD]">
        <Image
          src={current.url}
          alt={current.alt}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 440px"
          unoptimized={isApiMediaUrl(current.url)}
          className="object-cover"
        />
      </div>
      {safeImages.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {safeImages.map((img, i) => (
            <button
              key={`${img.url}-${i}`}
              type="button"
              onClick={() => setActiveIdx(i)}
              aria-label={`View photo ${i + 1}`}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl ring-2 transition cursor-pointer ${
                i === activeIdx ? "ring-[#205651]" : "ring-[#DCE3DD] opacity-75 hover:opacity-100"
              }`}
            >
              <Image
                src={img.url}
                alt={img.alt}
                fill
                sizes="64px"
                unoptimized={isApiMediaUrl(img.url)}
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
