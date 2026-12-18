"use client";

import { PageTitle } from "@/components/shared/PageTitle";
import { cn } from "@/lib/utils";
import {
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  Code2,
  Database,
  GitBranch,
  GitFork,
  Layers,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Scan,
  Shield,
  Users,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FLOW_DIAGRAMS,
  SYSTEM_ROLES,
  type FlowAccent,
  type FlowDiagram,
  type FlowEdge,
  type FlowNode,
  type FlowNodeKind,
  type SystemRoleFilter,
} from "./flujo.data";

const ACCENT_STYLES: Record<
  FlowAccent,
  { card: string; badge: string; ring: string; dot: string }
> = {
  blue: {
    card: "border-blue-500/35 bg-blue-500/5 hover:border-blue-500/70 dark:bg-blue-500/10",
    badge: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
    ring: "ring-2 ring-blue-500 border-blue-500 shadow-lg shadow-blue-500/20",
    dot: "bg-blue-500",
  },
  cyan: {
    card: "border-cyan-500/35 bg-cyan-500/5 hover:border-cyan-500/70 dark:bg-cyan-500/10",
    badge: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300",
    ring: "ring-2 ring-cyan-500 border-cyan-500 shadow-lg shadow-cyan-500/20",
    dot: "bg-cyan-500",
  },
  emerald: {
    card: "border-emerald-500/35 bg-emerald-500/5 hover:border-emerald-500/70 dark:bg-emerald-500/10",
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    ring: "ring-2 ring-emerald-500 border-emerald-500 shadow-lg shadow-emerald-500/20",
    dot: "bg-emerald-500",
  },
  amber: {
    card: "border-amber-500/35 bg-amber-500/5 hover:border-amber-500/70 dark:bg-amber-500/10",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    ring: "ring-2 ring-amber-500 border-amber-500 shadow-lg shadow-amber-500/20",
    dot: "bg-amber-500",
  },
  purple: {
    card: "border-purple-500/35 bg-purple-500/5 hover:border-purple-500/70 dark:bg-purple-500/10",
    badge: "bg-purple-500/15 text-purple-700 dark:text-purple-300",
    ring: "ring-2 ring-purple-500 border-purple-500 shadow-lg shadow-purple-500/20",
    dot: "bg-purple-500",
  },
  rose: {
    card: "border-rose-500/35 bg-rose-500/5 hover:border-rose-500/70 dark:bg-rose-500/10",
    badge: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    ring: "ring-2 ring-rose-500 border-rose-500 shadow-lg shadow-rose-500/20",
    dot: "bg-rose-500",
  },
  indigo: {
    card: "border-indigo-500/35 bg-indigo-500/5 hover:border-indigo-500/70 dark:bg-indigo-500/10",
    badge: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
    ring: "ring-2 ring-indigo-500 border-indigo-500 shadow-lg shadow-indigo-500/20",
    dot: "bg-indigo-500",
  },
  slate: {
    card: "border-slate-400/40 bg-slate-500/5 hover:border-slate-400 dark:bg-slate-800/60",
    badge: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
    ring: "ring-2 ring-slate-500 border-slate-500 shadow-lg",
    dot: "bg-slate-500",
  },
};

const KIND_LABELS: Record<
  FlowNodeKind,
  { label: string; icon: typeof CircleDot }
> = {
  start: { label: "Inicio", icon: CircleDot },
  process: { label: "Proceso", icon: Layers },
  decision: { label: "Decisión", icon: GitFork },
  data: { label: "Fuente de Datos", icon: Database },
  end: { label: "Salida / Cierre", icon: CheckCircle2 },
};

type Side = "top" | "right" | "bottom" | "left";

function getAnchor(node: FlowNode, side: Side): { x: number; y: number } {
  const w = node.width ?? 190;
  const h = node.height ?? 76;
  switch (side) {
    case "top":
      return { x: node.x + w / 2, y: node.y };
    case "bottom":
      return { x: node.x + w / 2, y: node.y + h };
    case "left":
      return { x: node.x, y: node.y + h / 2 };
    case "right":
      return { x: node.x + w, y: node.y + h / 2 };
  }
}

function buildEdgeGeometry(edge: FlowEdge, nodesById: Map<string, FlowNode>) {
  const fromNode = nodesById.get(edge.from);
  const toNode = nodesById.get(edge.to);
  if (!fromNode || !toNode) return null;

  const fromSide: Side = edge.fromSide ?? "right";
  const toSide: Side = edge.toSide ?? "left";
  const p1 = getAnchor(fromNode, fromSide);
  const p2 = getAnchor(toNode, toSide);

  const offset = 50;
  const c1 = {
    x:
      fromSide === "right"
        ? p1.x + offset
        : fromSide === "left"
          ? p1.x - offset
          : p1.x,
    y:
      fromSide === "bottom"
        ? p1.y + offset
        : fromSide === "top"
          ? p1.y - offset
          : p1.y,
  };
  const c2 = {
    x:
      toSide === "right"
        ? p2.x + offset
        : toSide === "left"
          ? p2.x - offset
          : p2.x,
    y:
      toSide === "bottom"
        ? p2.y + offset
        : toSide === "top"
          ? p2.y - offset
          : p2.y,
  };

  const d = `M ${p1.x} ${p1.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`;
  const midX = 0.125 * p1.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * p2.x;
  const midY = 0.125 * p1.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * p2.y;

  return { d, midX, midY };
}

export function FlujoSistemaContent() {
  const [activeDiagramId, setActiveDiagramId] = useState<string>(
    FLOW_DIAGRAMS[0].id,
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    FLOW_DIAGRAMS[0].nodes[0].id,
  );
  const [roleFilter, setRoleFilter] = useState<SystemRoleFilter>("Todos");
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showInspector, setShowInspector] = useState<boolean>(true);
  const [autoFit, setAutoFit] = useState<boolean>(true);
  const [manualZoom, setManualZoom] = useState<number>(1);
  const [fitScale, setFitScale] = useState<number>(1);

  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const diagram: FlowDiagram = useMemo(
    () =>
      FLOW_DIAGRAMS.find((d) => d.id === activeDiagramId) ?? FLOW_DIAGRAMS[0],
    [activeDiagramId],
  );

  const nodesById = useMemo(
    () => new Map(diagram.nodes.map((n) => [n.id, n])),
    [diagram],
  );

  const selectedNode: FlowNode = useMemo(
    () => nodesById.get(selectedNodeId) ?? diagram.nodes[0],
    [nodesById, selectedNodeId, diagram],
  );

  const effectiveZoom = autoFit ? fitScale : manualZoom;

  const computeFitScale = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const pad = 32;
    const availW = Math.max(320, el.clientWidth - pad);
    const availH = Math.max(240, el.clientHeight - pad);
    const scaleW = availW / diagram.width;
    const scaleH = availH / diagram.height;
    const next = isFullscreen
      ? Math.min(scaleW, scaleH, 1.5)
      : Math.min(scaleW, 1.1);
    setFitScale(Math.max(0.45, +next.toFixed(3)));
  }, [diagram.width, diagram.height, isFullscreen]);

  useEffect(() => {
    computeFitScale();
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => computeFitScale());
    observer.observe(el);
    return () => observer.disconnect();
  }, [computeFitScale, showInspector, isFullscreen]);

  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullscreen]);

  const toggleFullscreen = async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      setAutoFit(true);
      try {
        if (rootRef.current?.requestFullscreen) {
          await rootRef.current.requestFullscreen();
        }
      } catch {
        // Fallback: CSS fixed inset-0 fullscreen still applies
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore
      }
    }
  };

  const handleSelectDiagram = (next: FlowDiagram) => {
    setActiveDiagramId(next.id);
    setSelectedNodeId(next.nodes[0].id);
  };

  const handleZoomStep = (delta: number) => {
    const base = autoFit ? fitScale : manualZoom;
    setAutoFit(false);
    setManualZoom(Math.min(1.6, Math.max(0.45, +(base + delta).toFixed(2))));
  };

  const nodeMatchesRole = (node: FlowNode) =>
    roleFilter === "Todos" || node.roles.includes(roleFilter);

  return (
    <div
      ref={rootRef}
      className={cn(
        "flex flex-col",
        isFullscreen
          ? "fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 gap-3 overflow-hidden"
          : "p-6 space-y-5",
      )}
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        {isFullscreen ? (
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/25 text-blue-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
              <GitBranch className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                {diagram.title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {diagram.summary}
              </p>
            </div>
          </div>
        ) : (
          <PageTitle
            icon={GitBranch}
            title="Arquitectura y Flujo del Sistema"
            badge={
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                <Shield className="w-3 h-3" />
                Exclusivo SuperAdmin
              </span>
            }
            subtitle="Mapa interactivo de los procesos reales, roles, permisos y reglas de negocio de SaludMercal"
          />
        )}

        {/* Toolbar Controls */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-xs">
            <button
              type="button"
              onClick={() => handleZoomStep(-0.15)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Alejar"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoFit(false);
                setManualZoom(1);
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Zoom 100%"
            >
              {Math.round(effectiveZoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => handleZoomStep(0.15)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Acercar"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-slate-200 dark:bg-slate-800 mx-0.5" />
            <button
              type="button"
              onClick={() => {
                setAutoFit(true);
                computeFitScale();
              }}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer",
                autoFit
                  ? "bg-blue-500/15 text-blue-700 dark:text-cyan-300"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
              )}
              title="Ajustar diagrama al ancho disponible"
            >
              <Scan className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ajustar</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-xs transition-colors cursor-pointer"
            title={showInspector ? "Ocultar panel de detalle" : "Mostrar panel de detalle"}
          >
            {showInspector ? (
              <PanelRightClose className="w-4 h-4 text-slate-500" />
            ) : (
              <PanelRightOpen className="w-4 h-4 text-blue-500" />
            )}
            <span className="hidden sm:inline">
              {showInspector ? "Ocultar detalle" : "Ver detalle"}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className={cn(
              "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer",
              isFullscreen
                ? "bg-slate-800 dark:bg-slate-700 text-white hover:bg-slate-900"
                : "bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white shadow-blue-500/20",
            )}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4" />
                <span>Salir (Esc)</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4" />
                <span>Pantalla Completa</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Process Tabs + Role Filter */}
      <div className="flex flex-col gap-2.5 shrink-0">
        <div className="flex flex-wrap gap-2">
          {FLOW_DIAGRAMS.map((item) => {
            const active = item.id === diagram.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectDiagram(item)}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium border transition-all cursor-pointer",
                  active
                    ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/20"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-slate-600",
                )}
              >
                {item.shortTitle}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            <Users className="w-3.5 h-3.5" />
            Resaltar por rol:
          </span>
          {SYSTEM_ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer",
                roleFilter === r
                  ? "bg-blue-500/15 text-blue-700 dark:text-cyan-300 border border-blue-500/30"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent",
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Main Layout: Canvas + Inspector */}
      <div
        className={cn(
          "grid grid-cols-1 gap-5 items-start",
          isFullscreen && "flex-1 min-h-0 items-stretch",
          showInspector && "xl:grid-cols-12",
        )}
      >
        {/* Interactive Canvas */}
        <div
          className={cn(
            "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden flex flex-col",
            showInspector ? "xl:col-span-8" : "col-span-1",
            isFullscreen && "h-full min-h-0",
          )}
        >
          {!isFullscreen && (
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {diagram.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {diagram.summary}
                </p>
              </div>
            </div>
          )}

          <div
            ref={viewportRef}
            className={cn(
              "overflow-auto p-4 bg-slate-50/60 dark:bg-slate-950/60 flex items-center justify-center",
              isFullscreen ? "flex-1 min-h-0" : "min-h-[420px]",
            )}
          >
            <div
              style={{
                width: diagram.width * effectiveZoom,
                height: diagram.height * effectiveZoom,
              }}
              className="relative shrink-0"
            >
              <div
                style={{
                  width: diagram.width,
                  height: diagram.height,
                  transform: `scale(${effectiveZoom})`,
                  transformOrigin: "top left",
                }}
                className="relative rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs"
              >
                {/* Subtle grid background */}
                <div
                  className="absolute inset-0 opacity-[0.04] dark:opacity-[0.07] pointer-events-none rounded-xl"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle, currentColor 1px, transparent 1px)",
                    backgroundSize: "20px 20px",
                  }}
                />

                {/* SVG Edges */}
                <svg
                  width={diagram.width}
                  height={diagram.height}
                  className="absolute inset-0 pointer-events-none"
                >
                  <defs>
                    <marker
                      id="flow-arrow"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="7"
                      markerHeight="7"
                      orient="auto-start-reverse"
                    >
                      <path
                        d="M 0 1 L 10 5 L 0 9 z"
                        className="fill-slate-400 dark:fill-slate-500"
                      />
                    </marker>
                    <marker
                      id="flow-arrow-active"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="7"
                      markerHeight="7"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" className="fill-blue-500" />
                    </marker>
                  </defs>

                  {diagram.edges.map((edge) => {
                    const geom = buildEdgeGeometry(edge, nodesById);
                    if (!geom) return null;

                    const isHighlighted =
                      edge.from === selectedNode.id ||
                      edge.to === selectedNode.id;

                    return (
                      <g key={edge.id}>
                        <path
                          d={geom.d}
                          fill="none"
                          strokeWidth={isHighlighted ? 2.4 : 1.6}
                          strokeDasharray={edge.dashed ? "5 5" : undefined}
                          markerEnd={
                            isHighlighted
                              ? "url(#flow-arrow-active)"
                              : "url(#flow-arrow)"
                          }
                          className={cn(
                            "transition-colors duration-200",
                            isHighlighted
                              ? "stroke-blue-500"
                              : "stroke-slate-300 dark:stroke-slate-700",
                          )}
                        />
                        {edge.label && (
                          <g transform={`translate(${geom.midX}, ${geom.midY})`}>
                            <rect
                              x={-edge.label.length * 3.1 - 7}
                              y={-10}
                              width={edge.label.length * 6.2 + 14}
                              height={20}
                              rx={6}
                              className={cn(
                                "stroke-1",
                                isHighlighted
                                  ? "fill-blue-50 dark:fill-blue-950 stroke-blue-300 dark:stroke-blue-700"
                                  : "fill-white dark:fill-slate-900 stroke-slate-200 dark:stroke-slate-700",
                              )}
                            />
                            <text
                              textAnchor="middle"
                              dominantBaseline="central"
                              className={cn(
                                "text-[10px] font-medium",
                                isHighlighted
                                  ? "fill-blue-700 dark:fill-blue-300"
                                  : "fill-slate-500 dark:fill-slate-400",
                              )}
                            >
                              {edge.label}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Interactive Nodes */}
                {diagram.nodes.map((node) => {
                  const style = ACCENT_STYLES[node.accent];
                  const kindMeta = KIND_LABELS[node.kind];
                  const KindIcon = kindMeta.icon;
                  const isSelected = node.id === selectedNode.id;
                  const matchesRole = nodeMatchesRole(node);

                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      style={{
                        left: node.x,
                        top: node.y,
                        width: node.width ?? 190,
                        height: node.height ?? 76,
                      }}
                      className={cn(
                        "absolute text-left rounded-xl border p-3 transition-all duration-200 cursor-pointer flex flex-col justify-between bg-white dark:bg-slate-900",
                        style.card,
                        isSelected && style.ring,
                        !matchesRole && "opacity-25 grayscale",
                      )}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold",
                            style.badge,
                          )}
                        >
                          <KindIcon className="w-3 h-3" />
                          {kindMeta.label}
                        </span>
                        <span
                          className={cn("w-2 h-2 rounded-full shrink-0", style.dot)}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {node.label}
                        </p>
                        {node.sublabel && (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {node.sublabel}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Node Detail Inspector */}
        {showInspector && (
          <div
            className={cn(
              "xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5 shadow-xs",
              isFullscreen && "overflow-y-auto h-full",
            )}
          >
            <div>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold mb-2",
                  ACCENT_STYLES[selectedNode.accent].badge,
                )}
              >
                {KIND_LABELS[selectedNode.kind].label}
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {selectedNode.label}
              </h3>
              {selectedNode.sublabel && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedNode.sublabel}
                </p>
              )}
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedNode.description}
            </p>

            {/* Roles */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Roles que participan
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {selectedNode.roles.map((r) => (
                  <span
                    key={r}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700"
                  >
                    {r}
                  </span>
                ))}
              </div>
            </div>

            {/* Business Rules */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Reglas de negocio
              </h4>
              <ul className="space-y-2">
                {selectedNode.rules.map((rule) => (
                  <li
                    key={rule}
                    className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Technical refs */}
            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5" />
                Referencias técnicas
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {selectedNode.technicalRefs.map((ref) => (
                  <code
                    key={ref}
                    className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-cyan-300"
                  >
                    {ref}
                  </code>
                ))}
              </div>
            </div>

            {selectedNode.routeHref && (
              <Link
                href={selectedNode.routeHref}
                className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white text-sm font-semibold shadow-md shadow-blue-500/20 transition-all"
              >
                <span>{selectedNode.routeLabel ?? "Ir al módulo"}</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
