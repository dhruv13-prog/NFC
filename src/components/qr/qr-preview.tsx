"use client";

import React, { useEffect, useState } from "react";
import { generateQrPngDataUrl, type QrRenderOptions } from "@/lib/qr-export";
import { cn } from "@/lib/utils";

interface QrPreviewProps {
  url: string;
  cardCode?: string;
  options?: QrRenderOptions;
  className?: string;
  sizeClass?: string;
}

export function QrPreview({
  url,
  cardCode,
  options,
  className,
  sizeClass = "h-44 w-44",
}: QrPreviewProps) {
  const [src, setSrc] = useState<string>("");

  useEffect(() => {
    let active = true;
    generateQrPngDataUrl(url, {
      size: 512,
      fgColor: options?.fgColor || "#0F172A",
      bgColor: options?.bgColor || "#FFFFFF",
      includeLogo: options?.includeLogo ?? false,
      includeLabel: options?.includeLabel ?? false,
      labelText: cardCode,
    })
      .then((dataUrl) => {
        if (active) setSrc(dataUrl);
      })
      .catch(() => {
        if (active) setSrc("");
      });
    return () => {
      active = false;
    };
  }, [
    url,
    cardCode,
    options?.fgColor,
    options?.bgColor,
    options?.includeLogo,
    options?.includeLabel,
  ]);

  if (!src) {
    return (
      <div
        className={cn(
          "animate-pulse rounded-xl border border-slate-200 bg-slate-100",
          sizeClass,
          className
        )}
      />
    );
  }

  return (
    <img
      src={src}
      alt={cardCode ? `QR Code for ${cardCode}` : "QR Code preview"}
      className={cn(
        "rounded-xl border border-slate-200 bg-white object-contain p-1.5",
        sizeClass,
        className
      )}
    />
  );
}
