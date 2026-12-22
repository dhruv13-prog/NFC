import React from "react";
import { cn } from "@/lib/utils";

interface NfcLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  subtitle?: string;
  inverted?: boolean;
}

export function NfcLogo({
  className,
  size = "md",
  showText = true,
  subtitle,
  inverted = false,
}: NfcLogoProps) {
  const iconDims =
    size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8 w-8";
  const textSize =
    size === "sm" ? "text-base" : size === "lg" ? "text-xl" : "text-lg";

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div
        className={cn(
          "relative flex items-center justify-center rounded-xl shadow-sm",
          inverted
            ? "bg-white text-indigo-600"
            : "bg-gradient-to-br from-indigo-600 via-indigo-600 to-blue-600 text-white",
          iconDims
        )}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-5 w-5"
          aria-hidden="true"
        >
          {/* QR Corner Finder */}
          <rect
            x="5"
            y="5"
            width="9"
            height="9"
            rx="2"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <rect x="8.2" y="8.2" width="2.6" height="2.6" rx="0.6" fill="currentColor" />
          {/* Bottom-left QR dot */}
          <rect
            x="5"
            y="18"
            width="9"
            height="9"
            rx="2"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <rect x="8.2" y="21.2" width="2.6" height="2.6" rx="0.6" fill="currentColor" />
          {/* NFC Signal Arcs */}
          <path
            d="M18.5 11.5C20.4 13.4 20.4 18.6 18.5 20.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M22.2 8.2C25.6 11.6 25.6 20.4 22.2 23.8"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Anchor dot */}
          <circle cx="17.5" cy="25.5" r="1.5" fill="currentColor" />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              "font-semibold tracking-tight",
              textSize,
              inverted ? "text-white" : "text-slate-950"
            )}
          >
            NFC <span className={inverted ? "text-indigo-200" : "text-indigo-600"}>Code</span>
          </span>
          {subtitle && (
            <span
              className={cn(
                "mt-0.5 text-[10px] font-medium uppercase tracking-wider",
                inverted ? "text-slate-300" : "text-slate-500"
              )}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
