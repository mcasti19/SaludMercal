"use client";

import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface PageTitleProps {
  icon: LucideIcon;
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  accent?: "blue" | "emerald";
}

export function PageTitle({
  icon: Icon,
  title,
  subtitle,
  badge,
  accent = "blue",
}: PageTitleProps) {
  return (
    <div className="flex items-start gap-3.5 min-w-0">
      <div
        className={cn(
          "w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 shadow-xs",
          accent === "emerald"
            ? "bg-linear-to-br from-emerald-500/15 to-teal-500/15 border-emerald-500/25 text-emerald-600 dark:text-emerald-400"
            : "bg-linear-to-br from-blue-500/15 to-cyan-500/15 border-blue-500/25 text-blue-600 dark:text-cyan-400",
        )}
      >
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-slate-900 dark:text-white text-2xl font-bold tracking-tight leading-tight">
            {title}
          </h1>
          {badge}
        </div>
        {subtitle && (
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
