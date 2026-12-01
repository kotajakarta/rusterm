import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { serverColor } from "../format";
import type { Server, Tab, UpdateCheckResult } from "../types";
import {
  DEFAULT_FONT_SIZE,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  layoutDimensions,
  type LayoutKind,
} from "../layout";
import { computeTabScrollState, filterOpenTabs, type TabScrollState } from "../tabStrip";
import { Icon, type IconName } from "./Icon";
import { SnapLayoutPicker } from "./SnapLayoutPicker";

interface TabBarProps {
  tabs: Tab[];
  activeId: string | null;
  /** Tabs currently shown in one of the split panes. */
  visibleIds: Set<string>;
  layout: LayoutKind;
  onLayout: (layout: LayoutKind, targetSlot?: number) => void;
  fontSize: number;
  onStepFontSize: (delta: number) => void;
  onResetFontSize: () => void;
  broadcastMode?: boolean;
  onToggleBroadcast?: () => void;
  workspaceMode?: "terminal" | "files" | "containers" | "database" | "storage";
  onChangeWorkspaceMode?: (mode: "terminal" | "files" | "containers" | "database" | "storage") => void;
  onOpenFiles?: () => void;
  onOpenContainers?: () => void;
  onOpenDatabase?: () => void;
  onOpenStorage?: () => void;
  servers: Map<number, Server>;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onOpenPalette: () => void;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  updateInfo?: UpdateCheckResult | null;
  onOpenUpdate?: () => void;
  multiPane?: boolean;
  currentPage?: number;
  totalPages?: number;
  tabPages?: Map<string, number>;
  onGoToPage?: (page: number) => void;
  onAddPage?: () => void;
  draggingTabId?: string | null;
  onStartTabDrag?: (tabId: string) => void;
  onEndDrag?: () => void;
  onDropTabToPage?: (tabId: string, targetPage: number) => void;
}

const STATUS_LABEL: Record<Tab["status"], string> = {
  connecting: "Menghubungkan",
  connected: "Terhubung",
  closed: "Terputus",
  error: "Gagal",
};

const MAIN_LAYOUTS: { kind: LayoutKind; label: string; icon: IconName }[] = [
  { kind: "1", label: "Full screen (Satu panel)", icon: "layout1" },
  { kind: "2h", label: "Split atas & bawah (Dua baris)", icon: "layout2h" },
];

export function TabBar({
  tabs,
  activeId,
  visibleIds,
  layout,
  onLayout,
  fontSize,
  onStepFontSize,
  onResetFontSize,
  broadcastMode = false,
  onToggleBroadcast,
  workspaceMode = "terminal",
  onChangeWorkspaceMode,
  onOpenFiles,
  onOpenContainers,
  onOpenDatabase,
  onOpenStorage,
  servers,
  onSelect,
  onClose,
  onOpenPalette,
  sidebarOpen,
  onToggleSidebar,
  updateInfo,
  onOpenUpdate,
  multiPane = false,
  currentPage = 0,
  totalPages = 1,
  tabPages,
  onGoToPage,
  onAddPage,
  draggingTabId = null,
  onStartTabDrag,
  onEndDrag,
  onDropTabToPage,
}: TabBarProps) {
  const [showSnapPicker, setShowSnapPicker] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [showTabMenu, setShowTabMenu] = useState(false);
  const [tabMenuQuery, setTabMenuQuery] = useState("");
  const [dragOverPage, setDragOverPage] = useState<number | null>(null);
  const hoverPageTimerRef = useRef<number | null>(null);
  const [scrollState, setScrollState] = useState<TabScrollState>({
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
  });
  const pickerRef = useRef<HTMLDivElement>(null);
  const tabMenuRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const currentDims = layoutDimensions(layout);
  const [hoverDims, setHoverDims] = useState<{ rows: number; cols: number } | null>(null);
  const [manualRows, setManualRows] = useState(currentDims.rows);
  const [manualCols, setManualCols] = useState(currentDims.cols);

  const syncScrollState = useCallback(() => {
    const el = tabsRef.current;
    if (!el) return;
    setScrollState(computeTabScrollState(el.scrollLeft, el.clientWidth, el.scrollWidth));
  }, []);

  useEffect(() => {
    setManualRows(currentDims.rows);
    setManualCols(currentDims.cols);
  }, [currentDims.rows, currentDims.cols]);

  const clearHoverPageTimer = useCallback(() => {
    if (hoverPageTimerRef.current !== null) {
      window.clearTimeout(hoverPageTimerRef.current);
      hoverPageTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!draggingTabId) {
      clearHoverPageTimer();
      setDragOverPage(null);
    }
    return clearHoverPageTimer;
  }, [draggingTabId, clearHoverPageTimer]);

  // Keep the active tab in view when the strip scrolls (many tabs on a narrow screen).
  useEffect(() => {
    tabsRef.current
      ?.querySelector<HTMLElement>(".tab.is-active")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    syncScrollState();
  }, [activeId, tabs.length, syncScrollState]);

  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    syncScrollState();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncScrollState) : null;
    ro?.observe(el);
    window.addEventListener("resize", syncScrollState);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", syncScrollState);
    };
  }, [syncScrollState, tabs.length]);

  useEffect(() => {
    if (!showPicker && !showSnapPicker && !showTabMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (pickerRef.current && !pickerRef.current.contains(target)) {
        setShowPicker(false);
        setShowSnapPicker(false);
      }
      if (tabMenuRef.current && !tabMenuRef.current.contains(target)) {
        setShowTabMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowPicker(false);
        setShowSnapPicker(false);
        setShowTabMenu(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showPicker, showSnapPicker, showTabMenu]);

  const searchableTabs = useMemo(
    () =>
      tabs.map((t) => ({
        ...t,
        serverName: servers.get(t.serverId)?.name ?? "",
      })),
    [tabs, servers],
  );
  const filteredMenuTabs = useMemo(
    () => filterOpenTabs(searchableTabs, tabMenuQuery),
    [searchableTabs, tabMenuQuery],
  );

  const scrollTabsBy = (delta: number) => {
    const el = tabsRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  const displayRows = hoverDims ? hoverDims.rows : currentDims.rows;
  const displayCols = hoverDims ? hoverDims.cols : currentDims.cols;

  return (
    <div className="tabbar">
      {onToggleSidebar && (
        <button
          type="button"
          className={`icon-btn sidebar-toggle-btn${sidebarOpen ? " is-on" : ""}`}
          onClick={onToggleSidebar}
          aria-expanded={sidebarOpen}
          aria-label="Buka atau tutup daftar server"
          title="Daftar server & path"
        >
          <Icon name="menu" size={16} />
        </button>
      )}
      {onChangeWorkspaceMode && (
        <div className="workspace-mode-switch" role="tablist" aria-label="Mode Workspace">
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === "terminal"}
            className={`workspace-mode-btn${workspaceMode === "terminal" ? " is-active" : ""}`}
            onClick={() => onChangeWorkspaceMode("terminal")}
            title="Mode Terminal"
          >
            <Icon name="terminal" size={13} />
            <span>Terminal</span>
          </button>
          {servers.size > 0 && onOpenFiles && (
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === "files"}
              className={`workspace-mode-btn${workspaceMode === "files" ? " is-active" : ""}`}
              onClick={onOpenFiles}
              title="Buka File Manager (Cockpit) untuk server terminal aktif"
            >
              <Icon name="folder" size={13} />
              <span>File</span>
            </button>
          )}
          {servers.size > 0 && onOpenContainers && (
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === "containers"}
              className={`workspace-mode-btn${workspaceMode === "containers" ? " is-active" : ""}`}
              onClick={onOpenContainers}
              title="Buka modul Containers (Podman / Docker) untuk server terminal aktif"
            >
              <Icon name="box" size={13} />
              <span>Containers</span>
            </button>
          )}
          {onOpenDatabase && (
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === "database"}
              className={`workspace-mode-btn${workspaceMode === "database" ? " is-active" : ""}`}
              onClick={onOpenDatabase}
              title="Buka Database Client (PostgreSQL, MySQL, SQLite)"
            >
              <Icon name="database" size={13} />
              <span>Database</span>
            </button>
          )}
          {onOpenStorage && (
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === "storage"}
              className={`workspace-mode-btn${workspaceMode === "storage" ? " is-active" : ""}`}
              onClick={onOpenStorage}
              title="Buka Object Storage (S3, Cloudflare R2, MinIO)"
            >
              <Icon name="cloud" size={13} />
              <span>Storage</span>
            </button>
          )}
        </div>
      )}
      <div className="tabs-strip-wrap">
        {scrollState.hasOverflow && (
          <button
            type="button"
            className="tab-scroll-btn"
            disabled={!scrollState.canScrollLeft}
            onClick={() => scrollTabsBy(-220)}
            title="Geser tab ke kiri"
            aria-label="Geser tab ke kiri"
          >
            <Icon name="chevronLeft" size={14} />
          </button>
        )}
        <div
          className="tabs"
          role="tablist"
          aria-label="Terminal terbuka"
          ref={tabsRef}
          onScroll={syncScrollState}
          onWheel={(e) => {
            const el = tabsRef.current;
            if (!el || el.scrollWidth <= el.clientWidth) return;
            if (Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
              e.preventDefault();
              el.scrollLeft += e.deltaY;
              syncScrollState();
            }
          }}
        >
          {tabs.map((tab) => {
            const server = servers.get(tab.serverId);
            const tabPage = tabPages?.get(tab.id);
            return (
              <div
                key={tab.id}
                role="tab"
                tabIndex={0}
                aria-selected={tab.id === activeId}
                className={`tab${tab.id === activeId ? " is-active" : ""}${
                  visibleIds.has(tab.id) ? " is-visible" : ""
                }${draggingTabId === tab.id ? " is-dragging" : ""} status-${tab.status}`}
                style={{ ["--srv" as string]: serverColor(server?.color ?? "") }}
                draggable={multiPane}
                onDragStart={(e) => {
                  if (!multiPane) return;
                  const target = e.target as HTMLElement | null;
                  if (target?.closest("button")) {
                    e.preventDefault();
                    return;
                  }
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", tab.id);
                  onStartTabDrag?.(tab.id);
                }}
                onDragEnd={() => onEndDrag?.()}
                onClick={() => onSelect(tab.id)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(tab.id)}
                onAuxClick={(e) => e.button === 1 && onClose(tab.id)}
                title={
                  tabPage !== undefined
                    ? `${tab.title} (Halaman ${tabPage + 1} · ${STATUS_LABEL[tab.status]})`
                    : `${tab.title} (${STATUS_LABEL[tab.status]})`
                }
              >
                <span className="tab-status" aria-label={STATUS_LABEL[tab.status]} />
                <span className="tab-title">{tab.title}</span>
                {totalPages > 1 && tabPage !== undefined && (
                  <span className="tab-page-badge" aria-label={`Halaman ${tabPage + 1}`}>
                    H{tabPage + 1}
                  </span>
                )}
                <button
                  type="button"
                  className="tab-close"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose(tab.id);
                  }}
                  aria-label={`Tutup ${tab.title}`}
                >
                  <Icon name="close" size={12} />
                </button>
              </div>
            );
          })}
        </div>
        {scrollState.hasOverflow && (
          <button
            type="button"
            className="tab-scroll-btn"
            disabled={!scrollState.canScrollRight}
            onClick={() => scrollTabsBy(220)}
            title="Geser tab ke kanan"
            aria-label="Geser tab ke kanan"
          >
            <Icon name="chevron" size={14} />
          </button>
        )}
        {tabs.length > 1 && (
          <div className="tab-overflow-wrap" ref={tabMenuRef}>
            <button
              type="button"
              className={`tab-overflow-btn${showTabMenu ? " is-open" : ""}`}
              onClick={() => {
                setShowTabMenu((v) => !v);
                setTabMenuQuery("");
              }}
              aria-expanded={showTabMenu}
              aria-haspopup="dialog"
              title={`Daftar semua terminal terbuka (${tabs.length})`}
            >
              <span>{tabs.length}</span>
              <Icon name="down" size={12} />
            </button>
            {showTabMenu && (
              <div className="tab-overflow-menu" role="dialog" aria-label="Daftar tab terminal terbuka">
                <div className="tab-overflow-search-wrap">
                  <Icon name="search" size={13} />
                  <input
                    type="search"
                    className="tab-overflow-search"
                    placeholder="Cari terminal terbuka..."
                    value={tabMenuQuery}
                    onChange={(e) => setTabMenuQuery(e.target.value)}
                    autoFocus
                  />
                </div>
                <div className="tab-overflow-list">
                  {filteredMenuTabs.length === 0 && (
                    <div className="tab-overflow-empty">Tidak ada tab yang cocok.</div>
                  )}
                  {filteredMenuTabs.map((tab) => {
                    const server = servers.get(tab.serverId);
                    return (
                      <div
                        key={tab.id}
                        className={`tab-overflow-item${tab.id === activeId ? " is-active" : ""}${
                          visibleIds.has(tab.id) ? " is-visible" : ""
                        } status-${tab.status}`}
                        style={{ ["--srv" as string]: serverColor(server?.color ?? "") }}
                        onClick={() => {
                          onSelect(tab.id);
                          onChangeWorkspaceMode?.("terminal");
                          setShowTabMenu(false);
                        }}
                      >
                        <span className="tab-overflow-bar" />
                        <span className="tab-status" aria-label={STATUS_LABEL[tab.status]} />
                        <div className="tab-overflow-text">
                          <span className="tab-overflow-title">{tab.title}</span>
                          {tab.serverName && (
                            <span className="tab-overflow-server">{tab.serverName}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="tab-close"
                          title={`Tutup ${tab.title}`}
                          aria-label={`Tutup ${tab.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onClose(tab.id);
                          }}
                        >
                          <Icon name="close" size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {multiPane && tabs.length > 0 && onGoToPage && (
        <div
          className={`pane-pager${draggingTabId ? " is-drag-active" : ""}`}
          role="group"
          aria-label="Halaman panel terminal"
        >
          <button
            type="button"
            className="pane-pager-nav"
            disabled={currentPage <= 0}
            onClick={() => onGoToPage(currentPage - 1)}
            title="Halaman panel sebelumnya (Alt+PageUp)"
            aria-label="Halaman panel sebelumnya"
          >
            <Icon name="chevronLeft" size={12} />
          </button>
          {Array.from({ length: totalPages }, (_, pageIdx) => {
            const isCurrent = pageIdx === currentPage;
            const isOver = dragOverPage === pageIdx;
            return (
              <button
                key={pageIdx}
                type="button"
                className={`pane-pager-btn${isCurrent ? " is-active" : ""}${isOver ? " is-drag-over" : ""}`}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => onGoToPage(pageIdx)}
                onDragOver={(e) => {
                  if (!draggingTabId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dragOverPage !== pageIdx) {
                    setDragOverPage(pageIdx);
                    clearHoverPageTimer();
                    if (!isCurrent) {
                      hoverPageTimerRef.current = window.setTimeout(() => {
                        onGoToPage(pageIdx);
                        hoverPageTimerRef.current = null;
                      }, 450);
                    }
                  }
                }}
                onDragLeave={() => {
                  if (dragOverPage === pageIdx) {
                    setDragOverPage(null);
                    clearHoverPageTimer();
                  }
                }}
                onDrop={(e) => {
                  if (!draggingTabId) return;
                  e.preventDefault();
                  clearHoverPageTimer();
                  setDragOverPage(null);
                  onDropTabToPage?.(draggingTabId, pageIdx);
                }}
                title={
                  draggingTabId
                    ? `Lepaskan untuk memindahkan terminal ke Halaman ${pageIdx + 1} (tahan untuk membuka halaman)`
                    : `Halaman panel ${pageIdx + 1}`
                }
              >
                {pageIdx + 1}
              </button>
            );
          })}
          {onAddPage && (
            <button
              type="button"
              className={`pane-pager-btn pane-pager-add${dragOverPage === totalPages ? " is-drag-over" : ""}`}
              onClick={onAddPage}
              onDragOver={(e) => {
                if (!draggingTabId) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverPage !== totalPages) {
                  setDragOverPage(totalPages);
                  clearHoverPageTimer();
                }
              }}
              onDragLeave={() => {
                if (dragOverPage === totalPages) {
                  setDragOverPage(null);
                  clearHoverPageTimer();
                }
              }}
              onDrop={(e) => {
                if (!draggingTabId) return;
                e.preventDefault();
                clearHoverPageTimer();
                setDragOverPage(null);
                onDropTabToPage?.(draggingTabId, totalPages);
              }}
              title={
                draggingTabId
                  ? `Lepaskan untuk memindahkan terminal ke halaman baru (Halaman ${totalPages + 1})`
                  : "Tambah halaman panel baru"
              }
              aria-label="Tambah halaman panel baru"
            >
              +
            </button>
          )}
          <button
            type="button"
            className="pane-pager-nav"
            disabled={currentPage >= totalPages - 1}
            onClick={() => onGoToPage(currentPage + 1)}
            title="Halaman panel berikutnya (Alt+PageDown)"
            aria-label="Halaman panel berikutnya"
          >
            <Icon name="chevron" size={12} />
          </button>
        </div>
      )}
      <div className="font-switch" role="group" aria-label="Ukuran huruf terminal">
        <button
          type="button"
          className="font-step-btn"
          disabled={fontSize <= MIN_FONT_SIZE}
          onClick={() => onStepFontSize(-1)}
          title="Kecilkan ukuran huruf terminal (Alt+-)"
          aria-label="Kecilkan ukuran huruf terminal"
        >
          A−
        </button>
        <button
          type="button"
          className={`font-size-badge${fontSize !== DEFAULT_FONT_SIZE ? " is-changed" : ""}`}
          onClick={onResetFontSize}
          title={`Ukuran huruf ${fontSize}px — klik untuk reset ke ${DEFAULT_FONT_SIZE}px (Alt+0)`}
          aria-label={`Ukuran huruf ${fontSize} piksel, klik untuk reset`}
        >
          {fontSize}px
        </button>
        <button
          type="button"
          className="font-step-btn"
          disabled={fontSize >= MAX_FONT_SIZE}
          onClick={() => onStepFontSize(1)}
          title="Besarkan ukuran huruf terminal (Alt+=)"
          aria-label="Besarkan ukuran huruf terminal"
        >
          A+
        </button>
      </div>
      {visibleIds.size > 1 && onToggleBroadcast && (
        <button
          type="button"
          className={`icon-btn broadcast-toggle-btn${broadcastMode ? " is-on" : ""}`}
          onClick={onToggleBroadcast}
          aria-pressed={broadcastMode}
          title={
            broadcastMode
              ? "Mode Broadcast AKTIF: ketikan dikirim ke semua panel split"
              : "Aktifkan Mode Broadcast (ketik ke semua panel split sekaligus)"
          }
          aria-label="Mode Broadcast ke semua panel"
        >
          <Icon name="broadcast" size={15} />
        </button>
      )}
      <div className="layout-switch" role="radiogroup" aria-label="Tata letak terminal" ref={pickerRef}>
        {MAIN_LAYOUTS.map((item) => (
          <button
            key={item.kind}
            type="button"
            role="radio"
            aria-checked={layout === item.kind}
            className={`icon-btn${layout === item.kind ? " is-on" : ""}`}
            data-layout={item.kind}
            onClick={() => {
              setShowPicker(false);
              setShowSnapPicker(false);
              onLayout(item.kind);
            }}
            title={item.label}
            aria-label={item.label}
          >
            <Icon name={item.icon} size={15} />
          </button>
        ))}

        <button
          type="button"
          role="radio"
          aria-checked={(layout !== "1" && layout !== "2h") || showSnapPicker}
          className={`icon-btn snap-toggle-btn${(layout !== "1" && layout !== "2h") || showSnapPicker ? " is-on" : ""}`}
          onClick={() => {
            setShowSnapPicker((v) => !v);
            setShowPicker(false);
          }}
          title="Snap Layouts & Split lainnya (Alt+S)"
          aria-label="Snap Layouts & Split lainnya"
        >
          <Icon name="layoutSnap" size={15} />
        </button>

        {showSnapPicker && (
          <SnapLayoutPicker
            currentLayout={layout}
            onSelectSnap={(kind, slotIndex) => {
              setShowSnapPicker(false);
              onLayout(kind, slotIndex);
            }}
            onClose={() => setShowSnapPicker(false)}
            onOpenCustomGrid={() => {
              setShowSnapPicker(false);
              setShowPicker(true);
            }}
          />
        )}

        {showPicker && (
          <div className="grid-picker-popover" role="dialog" aria-label="Kustom tata letak terminal">
            <div className="grid-picker-header">
              <span className="grid-picker-title">Kustom Tata Letak</span>
              <span className="grid-picker-badge">
                {displayRows} × {displayCols} ({displayRows * displayCols} panel)
              </span>
            </div>
            <div
              className="grid-matrix"
              role="grid"
              aria-label="Pilih dimensi kotak"
              onMouseLeave={() => setHoverDims(null)}
            >
              {Array.from({ length: 4 }).map((_, r) => (
                <div key={r} className="grid-matrix-row" role="row">
                  {Array.from({ length: 4 }).map((_, c) => {
                    const rowNum = r + 1;
                    const colNum = c + 1;
                    const isHighlighted = rowNum <= displayRows && colNum <= displayCols;
                    return (
                      <button
                        key={c}
                        type="button"
                        role="gridcell"
                        className={`grid-matrix-cell${isHighlighted ? " is-active" : ""}`}
                        onMouseEnter={() => setHoverDims({ rows: rowNum, cols: colNum })}
                        onClick={() => {
                          onLayout(`${rowNum}x${colNum}`);
                          setShowPicker(false);
                        }}
                        title={`${rowNum} × ${colNum}`}
                        aria-label={`${rowNum} baris, ${colNum} kolom`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="grid-picker-manual">
              <div className="grid-input-group">
                <label className="grid-field">
                  <span>Baris</span>
                  <input
                    type="number"
                    min={1}
                    max={4}
                    value={manualRows}
                    onChange={(e) => setManualRows(Math.max(1, Math.min(4, parseInt(e.target.value, 10) || 1)))}
                  />
                </label>
                <span className="grid-multiply">×</span>
                <label className="grid-field">
                  <span>Kolom</span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={manualCols}
                    onChange={(e) => setManualCols(Math.max(1, Math.min(6, parseInt(e.target.value, 10) || 1)))}
                  />
                </label>
              </div>
              <button
                type="button"
                className="grid-apply-btn"
                onClick={() => {
                  onLayout(`${manualRows}x${manualCols}`);
                  setShowPicker(false);
                }}
              >
                Terapkan
              </button>
            </div>
          </div>
        )}
      </div>
      <button type="button" className="palette-btn" onClick={onOpenPalette} title="Lompat ke proyek (Alt+P)">
        <Icon name="search" size={14} />
        <span>Lompat ke proyek</span>
        <kbd>Alt+P</kbd>
      </button>
      {updateInfo?.has_update && onOpenUpdate && (
        <button
          type="button"
          className="header-update-btn"
          onClick={onOpenUpdate}
          title={`Pembaruan tersedia: v${updateInfo.latest_version} (saat ini v${updateInfo.current_version}) — klik untuk update`}
          aria-label={`Pembaruan tersedia versi ${updateInfo.latest_version}`}
        >
          <span className="header-update-dot" aria-hidden="true" />
          <span>update</span>
        </button>
      )}
    </div>
  );
}
