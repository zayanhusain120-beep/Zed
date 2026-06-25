import { useState } from "react";

interface ImageViewerProps {
  images: string[];
  alt?: string;
}

export function ImageViewer({ images, alt = "Project image" }: ImageViewerProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (images.length === 0) {
    return (
      <div className="aspect-[4/5] bg-zinc-900 rounded-2xl flex items-center justify-center text-muted-foreground text-sm">
        No image
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Main image */}
      <div className="aspect-[4/5] bg-zinc-900 rounded-2xl overflow-hidden">
        <img
          src={images[activeIndex]}
          alt={`${alt} ${activeIndex + 1}`}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {images.map((img, i) => (
            <button
              key={i}
              onClick={() => setActiveIndex(i)}
              className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all ${
                i === activeIndex
                  ? "border-foreground opacity-100"
                  : "border-transparent opacity-50 hover:opacity-75"
              }`}
            >
              <img src={img} alt={`Thumb ${i + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
