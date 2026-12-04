"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

interface MercalLogoProps {
  size?: number;
  priority?: boolean;
  className?: string;
}

/**
 * Official Mercal logo rendered through Next.js Image Optimization without altering the original artwork.
 */
export function MercalLogo({ size = 40, priority = false, className }: MercalLogoProps) {
  return (
    <Image
      src="/LogoOficial.png"
      alt="Logo Oficial MERCAL"
      width={size}
      height={size}
      sizes={`${size}px`}
      priority={priority}
      className={cn("object-contain shrink-0 select-none", className)}
    />
  );
}
