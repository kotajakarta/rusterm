import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { api, errorMessage, token } from "./api";
import { findPathBookmark, folderTitle } from "./fileBookmarks";
import { serverColor } from "./format";
import {
  activeTabId,
  addPage,
  addTabToPanes,
  type BookmarkUsageMap,
  clampFontSize,
  COMMON_SERVER_PATHS,
  currentPage,
  DEFAULT_FONT_SIZE,
  emptyPanes,
  focusSlot,
  getLayoutDefinition,
  goToPage,
  LAYOUTS,
  moveOrSwapSlot,
  moveTabToPage,
  pageCount,
  pageSize,
  pageSlots,
  placeTabInSlot,
  SNAP_LAYOUTS,
  rankFrequentBookmarks,
  recordBookmarkUse,
  removeTab,
  resizeTrack,
  setLayout,
  setLayoutWithSlot,
  showTab,
  slotPage,
  stepFontSize,
  type LayoutKind,
  type PaneState,
} from "./layout";
import { buildCdCommand } from "./shell";
import type { ModifierState, SpecialKey } from "./mobileKeys";
import { readString, writeString } from "./storage";
import {
  formatIdleLockLabel,
  IDLE_LOCK_KEY,
  isIdleExpired,
  normalizeIdleLockMinutes,
  type IdleLockMinutes,
} from "./idleLock";
import {
  clampSidebarWidth,
  DEFAULT_SIDEBAR_WIDTH,
  resolveSidebarDrag,
  SIDEBAR_WIDTH_KEY,
} from "./sidebarResize";
import type {
  Bookmark,
  ContainerDbHint,
  DbConnectionPrefill,
  Server,
  Snippet,
  Tab,
  TabStatus,
  UpdateCheckResult,
} from "./types";
import { shouldShowHeaderUpdate } from "./updateLogic";
import { BookmarkForm } from "./components/BookmarkForm";
import { ChangePin } from "./components/ChangePin";
import { CommandPalette } from "./components/CommandPalette";
import { ConfigBackupDialog } from "./components/ConfigBackupDialog";
import { ContainersView } from "./components/containers/ContainersView";
import { DbWorkspace } from "./components/db/DbWorkspace";
import { StorageWorkspace } from "./components/storage/StorageWorkspace";
import { FilesView } from "./components/files/FilesView";
import { Icon } from "./components/Icon";
import { MobileKeyBar } from "./components/MobileKeyBar";
import { ConfirmDialog } from "./components/Modal";
import { ServerForm } from "./components/ServerForm";
import { ServerInfo } from "./components/ServerInfo";
import { Sidebar } from "./components/Sidebar";
import { Snippets } from "./components/Snippets";
import { CloudflarePanel } from "./components/CloudflarePanel";
import { TailscalePanel } from "./components/TailscalePanel";
import { TabBar } from "./components/TabBar";
import { ToolsTray } from "./components/ToolsTray";
import { isAppShortcut, TerminalView, type Sender, type TerminalController } from "./components/TerminalView";
import { UpdateModal } from "./components/UpdateModal";
import { CloudflareSyncModal } from "./components/CloudflareSyncModal";

type Dialog =
  | { kind: "server"; server: Server | null; initialValues?: { host?: string; name?: string } }
  | { kind: "bookmark"; bookmark: Bookmark | null; serverId: number }
  | { kind: "confirm"; title: string; message: string; confirmLabel: string; action: () => Promise<void> }
  | { kind: "palette" }
  | { kind: "jump"; tabId: string }
  | { kind: "change-pin" }
  | { kind: "backup" }
  | { kind: "update" }
  | { kind: "sync" }
  | null;

const LAYOUT_KEY = "rusterm.layout";
const FONT_SIZE_KEY = "rusterm.fontSize";
const BOOKMARK_USAGE_KEY = "rusterm.bookmarkUsage";

function initialPanes(): PaneState {
  const saved = readString(LAYOUT_KEY, "termdeck.layout");
  if (saved) {
    if (LAYOUTS.some((l) => l.kind === saved) || SNAP_LAYOUTS.some((l) => l.kind === saved)) return emptyPanes(saved);
    if (/^\d+x\d+$/.test(saved.trim())) return emptyPanes(saved);
  }
  return emptyPanes("1");
}

function initialFontSize(): number {
  const saved = readString(FONT_SIZE_KEY, "termdeck.fontSize");
  if (!saved) return DEFAULT_FONT_SIZE;
  return clampFontSize(Number(saved));
}

function initialBookmarkUsage(): BookmarkUsageMap {
  const saved = readString(BOOKMARK_USAGE_KEY, "termdeck.bookmarkUsage");
  if (!saved) return {};
  try {
    const parsed = JSON.parse(saved) as BookmarkUsageMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

let tabCounter = 0;

export function App({ onLock }: { onLock: () => Promise<void> }) {
  const [servers, setServers] = useState<Server[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [panes, setPanes] = useState<PaneState>(initialPanes);
  const [fontSize, setFontSize] = useState<number>(initialFontSize);
  const [bookmarkUsage, setBookmarkUsage] = useState<BookmarkUsageMap>(initialBookmarkUsage);
  const [selectedServerId, setSelectedServerId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarMini, setSidebarMini] = useState<boolean>(() => {
    return readString("rusterm.sidebarMini", "termdeck.sidebarMini") === "true";
  });
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = readString(SIDEBAR_WIDTH_KEY);
    if (!saved) return DEFAULT_SIDEBAR_WIDTH;
    const viewportW = typeof window !== "undefined" ? window.innerWidth : undefined;
    return clampSidebarWidth(Number(saved), viewportW);
  });
  const [sidebarResizing, setSidebarResizing] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const sidebarWidthRef = useRef(sidebarWidth);
  sidebarWidthRef.current = sidebarWidth;
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [idleLockMinutes, setIdleLockMinutes] = useState<IdleLockMinutes>(() => {
    return normalizeIdleLockMinutes(readString(IDLE_LOCK_KEY));
  });
  const lastActiveRef = useRef<number>(Date.now());
  const [workspaceMode, setWorkspaceMode] = useState<"terminal" | "files" | "containers" | "database" | "storage">("terminal");
  const [pendingDbPrefill, setPendingDbPrefill] = useState<DbConnectionPrefill | null>(null);
  const [filesTargetReq, setFilesTargetReq] = useState<{
    serverId: number;
    path?: string;
    seq: number;
  } | null>(null);
  const [broadcastMode, setBroadcastMode] = useState(false);
  const [maximizedTabId, setMaximizedTabId] = useState<string | null>(null);
  const [modifiers, setModifiers] = useState<ModifierState>({ ctrl: false, alt: false });
  const senders = useRef(new Map<string, Sender>());
  const controllers = useRef(new Map<string, TerminalController>());

  const serverMap = useMemo(() => new Map(servers.map((s) => [s.id, s])), [servers]);
  const bookmarkMap = useMemo(() => new Map(bookmarks.map((b) => [b.id, b])), [bookmarks]);
  const groups = useMemo(
    () => [...new Set(servers.map((s) => s.group_name).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [servers],
  );
  const liveServerIds = useMemo(
    () => new Set(tabs.filter((t) => t.status === "connected").map((t) => t.serverId)),
    [tabs],
  );
  const openBookmarkIds = useMemo(
    () => new Set(tabs.flatMap((t) => (t.bookmarkId !== null ? [t.bookmarkId] : []))),
    [tabs],
  );
  const perPage = pageSize(panes.layout);
  const activePage = currentPage(panes);
  const totalPages = pageCount(panes);
  const activePageSlots = useMemo(() => pageSlots(panes, activePage), [panes, activePage]);
  const visibleIds = useMemo(
    () => new Set(activePageSlots.filter((id): id is string => id !== null)),
    [activePageSlots],
  );
  const tabPageMap = useMemo(() => {
    const map = new Map<string, number>();
    if (totalPages > 1) {
      for (const tab of tabs) {
        const page = slotPage(panes, tab.id);
        if (page !== -1) map.set(tab.id, page);
      }
    }
    return map;
  }, [panes, tabs, totalPages]);
  const activeId = activeTabId(panes);
  const activeTab = tabs.find((t) => t.id === activeId) ?? null;
  const selectedServer = selectedServerId !== null ? (serverMap.get(selectedServerId) ?? null) : null;
  const multiPane = perPage > 1;
  const layoutDef = getLayoutDefinition(panes.layout);
  const [dragPayload, setDragPayload] = useState<
    { kind: "slot"; fromIndex: number; tabId: string } | { kind: "tab"; tabId: string } | null
  >(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [colSizes, setColSizes] = useState<number[]>(() => [...layoutDef.defaultCols]);
  const [rowSizes, setRowSizes] = useState<number[]>(() => [...layoutDef.defaultRows]);
  const [dragging, setDragging] = useState<{
    type: "col" | "row";
    index: number;
    startPos: number;
    startSizes: number[];
  } | null>(null);
  const panesContainerRef = useRef<HTMLDivElement>(null);

  const effectiveCols = colSizes.length === layoutDef.cols ? colSizes : [...layoutDef.defaultCols];
  const effectiveRows = rowSizes.length === layoutDef.rows ? rowSizes : [...layoutDef.defaultRows];

  const onStartColResize = (e: React.PointerEvent, index: number) => {
    e.preventDefault();
    setDragging({
      type: "col",
      index,
      startPos: e.clientX,
      startSizes: [...effectiveCols],
    });
  };

  const onStartRowResize = (e: React.PointerEvent, index: number) => {
    e.preventDefault();
    setDragging({
      type: "row",
      index,
      startPos: e.clientY,
      startSizes: [...effectiveRows],
    });
  };

  const onResetColResize = () => {
    setColSizes([...layoutDef.defaultCols]);
  };

  const onResetRowResize = () => {
    setRowSizes([...layoutDef.defaultRows]);
  };

  useEffect(() => {
    if (!dragging) return;

    const onPointerMove = (e: PointerEvent) => {
      const container = panesContainerRef.current;
      if (!container) return;

      if (dragging.type === "col") {
        const rect = container.getBoundingClientRect();
        const totalWidth = rect.width;
        if (totalWidth <= 0) return;
        const deltaPx = e.clientX - dragging.startPos;
        const deltaPct = (deltaPx / totalWidth) * 100;
        const minPct = Math.max(5, (80 / totalWidth) * 100);
        setColSizes(resizeTrack(dragging.startSizes, dragging.index, deltaPct, minPct));
      } else {
        const rect = container.getBoundingClientRect();
        const totalHeight = rect.height;
        if (totalHeight <= 0) return;
        const deltaPx = e.clientY - dragging.startPos;
        const deltaPct = (deltaPx / totalHeight) * 100;
        const minPct = Math.max(5, (60 / totalHeight) * 100);
        setRowSizes(resizeTrack(dragging.startSizes, dragging.index, deltaPct, minPct));
      }
    };

    const onPointerUp = () => {
      setDragging(null);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [dragging]);

  const reload = useCallback(async () => {
    try {
      const [srv, bms, sns] = await Promise.all([api.listServers(), api.listBookmarks(), api.listSnippets()]);
      setServers(srv);
      setBookmarks(bms);
      setSnippets(sns);
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .checkUpdate()
      .then((res) => {
        if (!cancelled) setUpdateInfo(res);
      })
      .catch(() => {
        // Ignore background update check failures (e.g. offline or rate limited)
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!sidebarResizing) return;

    const onPointerMove = (e: PointerEvent) => {
      const left = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const rawWidth = e.clientX - left;
      const result = resolveSidebarDrag(rawWidth, window.innerWidth);
      if (result.mini) {
        setSidebarMini(true);
        writeString("rusterm.sidebarMini", "true");
        setSidebarResizing(false);
        return;
      }
      setSidebarWidth(result.width);
      sidebarWidthRef.current = result.width;
    };

    const onPointerUp = () => {
      setSidebarResizing(false);
      writeString(SIDEBAR_WIDTH_KEY, String(sidebarWidthRef.current));
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [sidebarResizing]);

  const onStartSidebarResize = (e: React.PointerEvent) => {
    if (sidebarMini) return;
    e.preventDefault();
    setSidebarResizing(true);
  };

  const onResetSidebarWidth = () => {
    setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
    sidebarWidthRef.current = DEFAULT_SIDEBAR_WIDTH;
    writeString(SIDEBAR_WIDTH_KEY, String(DEFAULT_SIDEBAR_WIDTH));
  };

  // Shell output keeps the session "active": a long-running job must not trigger auto-lock.
  const markTerminalActivity = useCallback(() => {
    lastActiveRef.current = Date.now();
  }, []);

  const handleChangeIdleLockMinutes = useCallback((next: IdleLockMinutes) => {
    setIdleLockMinutes(next);
    writeString(IDLE_LOCK_KEY, String(next));
    lastActiveRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (idleLockMinutes <= 0) return;
    lastActiveRef.current = Date.now();
    const markActive = () => {
      lastActiveRef.current = Date.now();
    };
    window.addEventListener("pointerdown", markActive, { passive: true });
    window.addEventListener("keydown", markActive, { passive: true });
    window.addEventListener("wheel", markActive, { passive: true });
    window.addEventListener("touchstart", markActive, { passive: true });

    const timer = window.setInterval(() => {
      if (isIdleExpired(lastActiveRef.current, Date.now(), idleLockMinutes)) {
        void onLock();
      }
    }, 15_000);

    return () => {
      window.removeEventListener("pointerdown", markActive);
      window.removeEventListener("keydown", markActive);
      window.removeEventListener("wheel", markActive);
      window.removeEventListener("touchstart", markActive);
      window.clearInterval(timer);
    };
  }, [idleLockMinutes, onLock]);

  const selectTab = useCallback(
    (id: string) => {
      setWorkspaceMode("terminal");
      setPanes((prev) => showTab(prev, id));
      const tab = tabs.find((t) => t.id === id);
      if (tab) setSelectedServerId(tab.serverId);
      setSidebarOpen(false);
    },
    [tabs],
  );

  const bumpBookmarkUsage = useCallback((bookmarkId: number | null) => {
    if (bookmarkId === null) return;
    setBookmarkUsage((prev) => {
      const next = recordBookmarkUse(prev, bookmarkId);
      writeString(BOOKMARK_USAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  /** Open a terminal; for a saved path, jump to its open tab first unless `newTab`. */
  const openTab = useCallback(
    (serverId: number, bookmarkId: number | null, newTab: boolean) => {
      const server = serverMap.get(serverId);
      if (!server) return;
      setDialog(null);
      setSidebarOpen(false);
      setWorkspaceMode("terminal");
      bumpBookmarkUsage(bookmarkId);
      if (!newTab && bookmarkId !== null) {
        const existing = tabs.find((t) => t.serverId === serverId && t.bookmarkId === bookmarkId);
        if (existing) {
          selectTab(existing.id);
          return;
        }
      }
      const bookmark = bookmarkId !== null ? bookmarkMap.get(bookmarkId) : undefined;
      tabCounter += 1;
      const tab: Tab = {
        id: `tab-${tabCounter}`,
        serverId,
        bookmarkId: bookmark ? bookmark.id : null,
        title: bookmark ? `${server.name}: ${bookmark.name}` : server.name,
        status: "connecting",
        session: 0,
      };
      setTabs((prev) => [...prev, tab]);
      setPanes((prev) => addTabToPanes(prev, tab.id));
      setSelectedServerId(serverId);
    },
    [serverMap, bookmarkMap, tabs, selectTab, bumpBookmarkUsage],
  );

  /** Open a common/preset path on a server, reusing or creating its bookmark automatically. */
  const openOrCreatePresetPath = useCallback(
    async (serverId: number, presetName: string, presetPath: string) => {
      setWorkspaceMode("terminal");
      const existing = bookmarks.find((b) => b.server_id === serverId && b.path === presetPath);
      if (existing) {
        openTab(serverId, existing.id, false);
        return;
      }
      try {
        const created = await api.createBookmark({
          server_id: serverId,
          name: presetName,
          path: presetPath,
          startup_cmd: "",
        });
        setBookmarks((prev) => [...prev, created]);
        bumpBookmarkUsage(created.id);
        tabCounter += 1;
        const server = serverMap.get(serverId);
        const tab: Tab = {
          id: `tab-${tabCounter}`,
          serverId,
          bookmarkId: created.id,
          title: server ? `${server.name}: ${created.name}` : created.name,
          status: "connecting",
          session: 0,
        };
        setTabs((prev) => [...prev, tab]);
        setPanes((prev) => addTabToPanes(prev, tab.id));
        setSelectedServerId(serverId);
      } catch (err) {
        setLoadError(errorMessage(err));
      }
    },
    [bookmarks, openTab, bumpBookmarkUsage, serverMap],
  );

  /**
   * File manager "Terminal": open a shell in `path` without adding it to the sidebar.
   * A folder that is already a saved path reuses that path (and its open tab).
   */
  const openTerminalAtPath = useCallback(
    (serverId: number, path: string) => {
      const saved = findPathBookmark(bookmarks, serverId, path);
      if (saved) {
        openTab(serverId, saved.id, false);
        return;
      }
      const server = serverMap.get(serverId);
      if (!server) return;
      setDialog(null);
      setSidebarOpen(false);
      setWorkspaceMode("terminal");
      tabCounter += 1;
      const tab: Tab = {
        id: `tab-${tabCounter}`,
        serverId,
        bookmarkId: null,
        startPath: path,
        title: `${server.name}: ${folderTitle(path)}`,
        status: "connecting",
        session: 0,
      };
      setTabs((prev) => [...prev, tab]);
      setPanes((prev) => addTabToPanes(prev, tab.id));
      setSelectedServerId(serverId);
    },
    [bookmarks, openTab, serverMap],
  );

  /** File manager bookmark = sidebar path: toggle it, then refresh the shared list. */
  const toggleFileBookmark = useCallback(
    async (serverId: number, path: string) => {
      try {
        await api.toggleFileBookmark(serverId, path);
      } catch (err) {
        setLoadError(errorMessage(err));
      }
      await reload();
    },
    [reload],
  );

  const closeTab = useCallback(
    (id: string) => {
      setMaximizedTabId((prev) => (prev === id ? null : prev));
      setPanes((prev) => removeTab(prev, id, tabs.map((t) => t.id)));
      setTabs((prev) => prev.filter((t) => t.id !== id));
    },
    [tabs],
  );

  const changeLayout = useCallback(
    (kind: LayoutKind, targetSlot?: number) => {
      setMaximizedTabId(null);
      setPanes((prev) => {
        if (targetSlot !== undefined) {
          return setLayoutWithSlot(prev, kind, targetSlot, tabs.map((t) => t.id));
        }
        return setLayout(prev, kind, tabs.map((t) => t.id));
      });
      const def = getLayoutDefinition(kind);
      setColSizes([...def.defaultCols]);
      setRowSizes([...def.defaultRows]);
      writeString(LAYOUT_KEY, kind);
    },
    [tabs],
  );

  const focusPane = useCallback(
    (index: number) => {
      setPanes((prev) => focusSlot(prev, index));
      const id = panes.slots[index];
      const tab = id ? tabs.find((t) => t.id === id) : undefined;
      if (tab) setSelectedServerId(tab.serverId);
    },
    [panes, tabs],
  );

  const handleGoToPage = useCallback((page: number) => {
    setMaximizedTabId(null);
    setPanes((prev) => goToPage(prev, page));
  }, []);

  const handleAddPage = useCallback(() => {
    setMaximizedTabId(null);
    setPanes((prev) => addPage(prev));
  }, []);

  const handleMoveTabToPage = useCallback((tabId: string, targetPage: number) => {
    setMaximizedTabId(null);
    setPanes((prev) => {
      if (prev.slots.includes(tabId)) {
        return moveTabToPage(prev, tabId, targetPage);
      }
      const per = pageSize(prev.layout);
      const nextWithPage = targetPage >= pageCount(prev) ? addPage(prev) : goToPage(prev, targetPage);
      const start = Math.max(0, targetPage) * per;
      const emptyOffset = pageSlots(nextWithPage, targetPage).indexOf(null);
      const targetIndex = start + (emptyOffset !== -1 ? emptyOffset : per - 1);
      return placeTabInSlot(nextWithPage, tabId, targetIndex);
    });
    setDragPayload(null);
    setDragOverSlot(null);
  }, []);

  const handleDropOnSlot = useCallback(
    (globalSlotIndex: number) => {
      if (!dragPayload) return;
      setMaximizedTabId(null);
      setPanes((prev) => {
        if (dragPayload.kind === "slot") {
          return moveOrSwapSlot(prev, dragPayload.fromIndex, globalSlotIndex);
        }
        return placeTabInSlot(prev, dragPayload.tabId, globalSlotIndex);
      });
      setDragPayload(null);
      setDragOverSlot(null);
    },
    [dragPayload],
  );

  const setTabStatus = useCallback((id: string, status: TabStatus) => {
    setTabs((prev) => prev.map((t) => (t.id === id && t.status !== status ? { ...t, status } : t)));
  }, []);

  const reconnectTab = useCallback((id: string) => {
    setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, session: t.session + 1, status: "connecting" } : t)));
  }, []);

  const registerSender = useCallback((id: string, sender: Sender | null) => {
    if (sender) senders.current.set(id, sender);
    else senders.current.delete(id);
  }, []);

  const registerController = useCallback((id: string, controller: TerminalController | null) => {
    if (controller) controllers.current.set(id, controller);
    else controllers.current.delete(id);
  }, []);

  const resetModifiers = useCallback(() => {
    setModifiers((prev) => (prev.ctrl || prev.alt ? { ctrl: false, alt: false } : prev));
  }, []);

  const handleBroadcastData = useCallback(
    (data: string): boolean => {
      if (!broadcastMode || visibleIds.size <= 1) return false;
      for (const id of visibleIds) {
        senders.current.get(id)?.(data);
      }
      return true;
    },
    [broadcastMode, visibleIds],
  );

  const handleSendCommand = useCallback(
    (command: string) => {
      if (broadcastMode && visibleIds.size > 1) {
        for (const id of visibleIds) {
          senders.current.get(id)?.(command);
        }
        return;
      }
      if (!activeId) return;
      senders.current.get(activeId)?.(command);
    },
    [activeId, broadcastMode, visibleIds],
  );

  const handleSpecialKey = useCallback(
    (key: SpecialKey) => {
      if (broadcastMode && visibleIds.size > 1) {
        for (const id of visibleIds) {
          controllers.current.get(id)?.sendSpecial(key, modifiers);
        }
        resetModifiers();
        return;
      }
      if (!activeId) return;
      controllers.current.get(activeId)?.sendSpecial(key, modifiers);
      resetModifiers();
    },
    [activeId, broadcastMode, visibleIds, modifiers, resetModifiers],
  );

  const handleStepFontSize = useCallback((delta: number) => {
    setFontSize((prev) => {
      const next = stepFontSize(prev, delta);
      writeString(FONT_SIZE_KEY, String(next));
      return next;
    });
  }, []);

  const handleResetFontSize = useCallback(() => {
    setFontSize(DEFAULT_FONT_SIZE);
    writeString(FONT_SIZE_KEY, String(DEFAULT_FONT_SIZE));
  }, []);

  const runSnippet = (snippet: Snippet) => {
    setSidebarOpen(false);
    handleSendCommand(snippet.command.replace(/\r?\n/g, "\r"));
  };

  const openFileManager = useCallback(
    (targetServerId?: number, targetPath?: string) => {
      const srvId = targetServerId ?? activeTab?.serverId ?? selectedServerId ?? servers[0]?.id;
      if (srvId === undefined) return;
      const bm = activeTab?.bookmarkId !== null && activeTab?.bookmarkId !== undefined ? bookmarkMap.get(activeTab.bookmarkId) : undefined;
      const path = targetPath ?? (bm && bm.server_id === srvId ? bm.path : undefined);
      setSidebarOpen(false);
      setSelectedServerId(srvId);
      setFilesTargetReq((prev) => ({
        serverId: srvId,
        path,
        seq: (prev?.seq ?? 0) + 1
      }));
      setWorkspaceMode("files");
    },
    [activeTab, selectedServerId, servers, bookmarkMap],
  );

  const openContainers = useCallback(
    (targetServerId?: number) => {
      const srvId = targetServerId ?? activeTab?.serverId ?? selectedServerId ?? servers[0]?.id;
      if (srvId === undefined) return;
      setSidebarOpen(false);
      setSelectedServerId(srvId);
      setWorkspaceMode("containers");
    },
    [activeTab, selectedServerId, servers],
  );

  const openDatabase = useCallback((targetServerId?: number) => {
    setSidebarOpen(false);
    if (targetServerId !== undefined) {
      setSelectedServerId(targetServerId);
    }
    setWorkspaceMode("database");
  }, []);

  const openContainerExecTerminal = useCallback(
    async (serverId: number, startupCmd: string, title: string) => {
      setWorkspaceMode("terminal");
      setSidebarOpen(false);
      try {
        const existing = bookmarks.find((b) => b.server_id === serverId && b.name === title);
        if (existing) {
          if (existing.startup_cmd !== startupCmd) {
            await api.updateBookmark(existing.id, {
              server_id: serverId,
              name: title,
              path: "~",
              startup_cmd: startupCmd,
            });
          }
          openTab(serverId, existing.id, true);
          return;
        }
        const created = await api.createBookmark({
          server_id: serverId,
          name: title,
          path: "~",
          startup_cmd: startupCmd,
        });
        setBookmarks((prev) => [...prev, created]);
        openTab(serverId, created.id, true);
      } catch {
        openTab(serverId, null, true);
      }
    },
    [bookmarks, openTab],
  );

  /** cd the shell of an open terminal to another saved path of the same server. */
  const jumpToPath = useCallback(
    (tabId: string, bookmark: Bookmark) => {
      const tab = tabs.find((t) => t.id === tabId);
      const server = tab ? serverMap.get(tab.serverId) : undefined;
      const send = senders.current.get(tabId);
      setDialog(null);
      if (!tab || !server || !send || tab.status !== "connected") return;
      bumpBookmarkUsage(bookmark.id);
      // Ctrl+U clears anything half-typed on the prompt before the cd command.
      send(`\x15${buildCdCommand(bookmark.path, bookmark.startup_cmd)}\r`);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId ? { ...t, bookmarkId: bookmark.id, title: `${server.name}: ${bookmark.name}` } : t,
        ),
      );
    },
    [tabs, serverMap, bumpBookmarkUsage],
  );

  // Keyboard shortcuts; state is read through a ref so the listener is registered once.
  const shortcutState = useRef({
    tabs,
    panes,
    activeTab,
    openTab,
    closeTab,
    selectTab,
    focusPane,
    handleGoToPage,
    dialog,
    handleStepFontSize,
    handleResetFontSize,
  });
  shortcutState.current = {
    tabs,
    panes,
    activeTab,
    openTab,
    closeTab,
    selectTab,
    focusPane,
    handleGoToPage,
    dialog,
    handleStepFontSize,
    handleResetFontSize,
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!isAppShortcut(event)) return;
      event.preventDefault();
      const state = shortcutState.current;
      // While a form is open only the palettes toggle, so tabs are not closed behind it.
      if (state.dialog && state.dialog.kind !== "palette" && state.dialog.kind !== "jump") return;
      const tab = state.activeTab;
      const cycleTabs = (step: number) => {
        const list = state.tabs;
        if (list.length === 0) return;
        const idx = list.findIndex((t) => t.id === tab?.id);
        state.selectTab(list[(idx + step + list.length) % list.length].id);
      };
      const cyclePanes = (step: number) => {
        const count = state.panes.slots.length;
        state.focusPane((state.panes.focused + step + count) % count);
      };
      switch (event.code) {
        case "KeyP":
          setDialog((d) => (d?.kind === "palette" ? null : { kind: "palette" }));
          break;
        case "KeyJ":
          if (tab) setDialog((d) => (d?.kind === "jump" ? null : { kind: "jump", tabId: tab.id }));
          break;
        case "KeyW":
          if (tab) state.closeTab(tab.id);
          break;
        case "KeyT":
          if (tab) state.openTab(tab.serverId, tab.bookmarkId, true);
          break;
        case "Equal":
          state.handleStepFontSize(1);
          break;
        case "Minus":
          state.handleStepFontSize(-1);
          break;
        case "Digit0":
          state.handleResetFontSize();
          break;
        case "ArrowRight":
          cycleTabs(1);
          break;
        case "ArrowLeft":
          cycleTabs(-1);
          break;
        case "ArrowDown":
          cyclePanes(1);
          break;
        case "ArrowUp":
          cyclePanes(-1);
          break;
        case "PageDown": {
          const total = pageCount(state.panes);
          if (total > 1) {
            state.handleGoToPage((currentPage(state.panes) + 1) % total);
          }
          break;
        }
        case "PageUp": {
          const total = pageCount(state.panes);
          if (total > 1) {
            state.handleGoToPage((currentPage(state.panes) - 1 + total) % total);
          }
          break;
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Ctrl+W (delete word in bash) closes the browser tab; ask before dropping open sessions.
  useEffect(() => {
    if (tabs.length === 0) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [tabs.length]);

  const reorderServers = (ids: number[]) => {
    // Show the new order immediately; the backend answer (or a reload on error) settles it.
    const byId = new Map(servers.map((s) => [s.id, s]));
    setServers(ids.flatMap((id) => byId.get(id) ?? []));
    api
      .reorderServers(ids)
      .then(setServers)
      .catch((err: unknown) => {
        setLoadError(errorMessage(err));
        void reload();
      });
  };

  const confirmDeleteServer = (server: Server) => {
    const count = bookmarks.filter((b) => b.server_id === server.id).length;
    setDialog({
      kind: "confirm",
      title: `Hapus ${server.name}?`,
      message:
        `Server ${server.username}@${server.host} beserta ${count} path tersimpannya akan dihapus dari RusTerm. ` +
        "Tab terminal yang terbuka ke server ini akan ditutup.",
      confirmLabel: "Hapus server",
      action: async () => {
        await api.deleteServer(server.id);
        const doomed = tabs.filter((t) => t.serverId === server.id);
        let order = tabs.map((t) => t.id);
        setPanes((prev) => {
          let next = prev;
          for (const tab of doomed) {
            next = removeTab(next, tab.id, order);
            order = order.filter((id) => id !== tab.id);
          }
          return next;
        });
        setTabs((prev) => prev.filter((t) => t.serverId !== server.id));
        if (selectedServerId === server.id) setSelectedServerId(null);
        await reload();
      },
    });
  };

  const confirmDeleteBookmark = (bookmark: Bookmark) => {
    setDialog({
      kind: "confirm",
      title: `Hapus path ${bookmark.name}?`,
      message: `Path ${bookmark.path} akan dihapus dari daftar. Folder di server tidak disentuh.`,
      confirmLabel: "Hapus path",
      action: async () => {
        await api.deleteBookmark(bookmark.id);
        await reload();
      },
    });
  };

  const jumpTab = dialog?.kind === "jump" ? tabs.find((t) => t.id === dialog.tabId) : undefined;
  const activeTabHasPaths = activeTab ? bookmarks.some((b) => b.server_id === activeTab.serverId) : false;
  const rankedBookmarks = useMemo(() => rankFrequentBookmarks(bookmarks, bookmarkUsage), [bookmarks, bookmarkUsage]);
  const homeTargetServer = selectedServer ?? servers[0] ?? null;

  return (
    <div
      className={`app${sidebarMini ? " is-sidebar-mini" : ""}${sidebarResizing ? " is-sidebar-resizing" : ""}`}
      style={!sidebarMini ? { ["--sidebar-w" as string]: `${sidebarWidth}px` } : undefined}
    >
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside ref={sidebarRef} className={`sidebar${sidebarOpen ? " is-open" : ""}${sidebarMini ? " is-mini" : ""}`}>
        <header className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="terminal" size={16} />
          </span>
          <span className="brand-name">RusTerm</span>
          <button
            type="button"
            className="icon-btn sidebar-mini-toggle"
            onClick={() => {
              setSidebarMini((prev) => {
                const next = !prev;
                try {
                  localStorage.setItem("rusterm.sidebarMini", String(next));
                } catch {
                  // ignore
                }
                return next;
              });
            }}
            title={sidebarMini ? "Perbesar Sidebar" : "Kecilkan Sidebar (Mini)"}
            aria-label={sidebarMini ? "Perbesar Sidebar" : "Kecilkan Sidebar (Mini)"}
          >
            <Icon name={sidebarMini ? "chevron" : "chevronLeft"} size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setDialog({ kind: "backup" })}
            title="Cadangkan & Pulihkan Konfigurasi (Export/Import)"
            aria-label="Cadangkan & Pulihkan Konfigurasi"
          >
            <Icon name="download" size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setDialog({ kind: "sync" })}
            title="Sinkronisasi Cloudflare KV (Antar Device)"
            aria-label="Sinkronisasi Cloudflare KV"
          >
            <Icon name="cloud" size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setDialog({ kind: "update" })}
            title="Pembaruan Aplikasi (GitHub: kotajakarta/rusterm)"
            aria-label="Pembaruan Aplikasi"
          >
            <Icon name="refresh" size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setDialog({ kind: "change-pin" })}
            title="Ganti PIN & Pengaturan Kunci Otomatis"
            aria-label="Ganti PIN & Pengaturan Kunci Otomatis"
          >
            <Icon name="key" size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => void onLock()}
            title={`Kunci RusTerm (Kunci otomatis: ${formatIdleLockLabel(idleLockMinutes)})`}
            aria-label="Kunci RusTerm"
          >
            <Icon name="lock" size={15} />
          </button>
          <button
            type="button"
            className="btn btn-small btn-primary add-server-btn"
            onClick={() => setDialog({ kind: "server", server: null })}
            title="Tambah Server"
            aria-label="Tambah Server"
          >
            <Icon name="plus" size={14} /> <span className="btn-label">Server</span>
          </button>
        </header>

        {!token && <p className="notice bad small">Token sesi tidak ditemukan. Buka RusTerm lewat http://localhost:1945 setelah menjalankan ./run.sh.</p>}
        {loadError && <p className="notice bad small">{loadError}</p>}

        <div className="sidebar-scroll">
          <Sidebar
            servers={servers}
            bookmarks={bookmarks}
            selectedServerId={selectedServerId}
            liveServerIds={liveServerIds}
            openBookmarkIds={openBookmarkIds}
            activeBookmarkId={activeTab?.bookmarkId ?? null}
            onSelectServer={setSelectedServerId}
            onOpen={openTab}
            onEditServer={(server) => setDialog({ kind: "server", server })}
            onDeleteServer={confirmDeleteServer}
            onAddBookmark={(server) => setDialog({ kind: "bookmark", bookmark: null, serverId: server.id })}
            onEditBookmark={(bookmark) => setDialog({ kind: "bookmark", bookmark, serverId: bookmark.server_id })}
            onDeleteBookmark={confirmDeleteBookmark}
            onOpenContainers={(sid) => openContainers(sid)}
            onOpenDatabase={(sid) => openDatabase(sid)}
            onReorder={reorderServers}
          />
        </div>

        {selectedServer && (
          <div className="sidebar-bottom">
            <ServerInfo
              key={selectedServer.id}
              server={selectedServer}
              onOpen={() => openTab(selectedServer.id, null, true)}
              onOpenContainers={() => openContainers(selectedServer.id)}
            />
          </div>
        )}
        <div className="sidebar-tools">
          <ToolsTray
            mini={sidebarMini}
            snippets={
              <Snippets
                snippets={snippets}
                canRun={activeTab?.status === "connected"}
                onRun={runSnippet}
                onChanged={() => void reload()}
              />
            }
            cloudflare={<CloudflarePanel />}
            tailscale={
              <TailscalePanel
                onQuickSSH={(host, name) => {
                  const existing = servers.find((s) => s.host === host);
                  if (existing) {
                    openTab(existing.id, null, false);
                  } else {
                    setDialog({ kind: "server", server: null, initialValues: { host, name } });
                  }
                }}
              />
            }
          />
        </div>
        {!sidebarMini && (
          <div
            className={`sidebar-resizer${sidebarResizing ? " is-dragging" : ""}`}
            role="separator"
            aria-orientation="vertical"
            aria-label="Ubah lebar sidebar"
            onPointerDown={onStartSidebarResize}
            onDoubleClick={onResetSidebarWidth}
            title="Geser untuk ubah lebar sidebar (klik ganda untuk reset)"
          />
        )}
      </aside>

      <main className="workspace">
        <TabBar
          tabs={tabs}
          activeId={activeId}
          visibleIds={visibleIds}
          layout={panes.layout}
          onLayout={changeLayout}
          fontSize={fontSize}
          onStepFontSize={handleStepFontSize}
          onResetFontSize={handleResetFontSize}
          broadcastMode={broadcastMode}
          onToggleBroadcast={() => setBroadcastMode((v) => !v)}
          workspaceMode={workspaceMode}
          onChangeWorkspaceMode={setWorkspaceMode}
          onOpenFiles={() => openFileManager()}
          onOpenContainers={() => openContainers()}
          onOpenDatabase={() => openDatabase()}
          onOpenStorage={() => setWorkspaceMode("storage")}
          servers={serverMap}
          onSelect={selectTab}
          onClose={closeTab}
          onOpenPalette={() => setDialog({ kind: "palette" })}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          updateInfo={shouldShowHeaderUpdate(updateInfo) ? updateInfo : null}
          onOpenUpdate={() => setDialog({ kind: "update" })}
          multiPane={multiPane}
          currentPage={activePage}
          totalPages={totalPages}
          tabPages={tabPageMap}
          onGoToPage={handleGoToPage}
          onAddPage={handleAddPage}
          draggingTabId={dragPayload?.tabId ?? null}
          onStartTabDrag={(tabId) => setDragPayload({ kind: "tab", tabId })}
          onEndDrag={() => {
            setDragPayload(null);
            setDragOverSlot(null);
          }}
          onDropTabToPage={handleMoveTabToPage}
        />

        {workspaceMode === "files" && (
          <FilesView
            servers={servers}
            activeServerId={selectedServerId ?? activeTab?.serverId ?? servers[0]?.id ?? null}
            onSelectServer={(sid) => setSelectedServerId(sid)}
            targetRequest={filesTargetReq}
            bookmarks={bookmarks}
            onToggleBookmark={(srvId, path) => void toggleFileBookmark(srvId, path)}
            onOpenTerminal={openTerminalAtPath}
          />
        )}

        {workspaceMode === "containers" && (
          <ContainersView
            servers={servers}
            activeServerId={selectedServerId ?? activeTab?.serverId ?? servers[0]?.id ?? null}
            onSelectServer={(sid) => setSelectedServerId(sid)}
            onOpenTerminal={(srvId, startupCmd, title) => {
              void openContainerExecTerminal(srvId, startupCmd, title);
            }}
            onQuickConnectDb={(srvId: number, hint: ContainerDbHint) => {
              const srv = servers.find((s) => s.id === srvId);
              const label = srv ? `${hint.container_name} (${srv.name})` : hint.container_name;
              setPendingDbPrefill({
                name: label,
                engine: hint.engine,
                host: hint.host,
                port: hint.port,
                username: hint.username,
                password: hint.password,
                default_database: hint.default_database,
                ssl_mode: hint.ssl_mode,
                ssh_server_id: srvId,
                warning: hint.warning,
              });
              setWorkspaceMode("database");
            }}
          />
        )}

        {workspaceMode === "database" && (
          <DbWorkspace
            servers={servers}
            preferredSshServerId={selectedServerId ?? activeTab?.serverId ?? null}
            prefill={pendingDbPrefill}
            onPrefillConsumed={() => setPendingDbPrefill(null)}
          />
        )}

        {workspaceMode === "storage" && <StorageWorkspace servers={servers} />}

        {tabs.length > 0 ? (
          <div
            ref={panesContainerRef}
            className={`panes layout-${panes.layout}${
              maximizedTabId && visibleIds.has(maximizedTabId) ? " has-maximized" : ""
            }${dragging ? (dragging.type === "col" ? " is-resizing" : " is-resizing is-resizing-h") : ""}`}
            style={{
              display: workspaceMode !== "terminal" ? "none" : undefined,
              gridTemplateAreas:
                maximizedTabId && visibleIds.has(maximizedTabId) ? '"pmax"' : layoutDef.areas,
              gridTemplateColumns:
                maximizedTabId && visibleIds.has(maximizedTabId)
                  ? "100%"
                  : effectiveCols.map((s) => `${s}%`).join(" "),
              gridTemplateRows:
                maximizedTabId && visibleIds.has(maximizedTabId)
                  ? "100%"
                  : effectiveRows.map((s) => `${s}%`).join(" "),
            }}
          >
            {!(maximizedTabId && visibleIds.has(maximizedTabId)) &&
              activePageSlots.map((id, localIndex) => {
                if (id !== null) return null;
                const globalIndex = activePage * perPage + localIndex;
                const isOver = dragPayload !== null && dragOverSlot === globalIndex;
                return (
                  <div
                    key={`empty-${globalIndex}`}
                    className={`pane-empty${multiPane && globalIndex === panes.focused ? " is-focused" : ""}${
                      isOver ? " is-drag-over" : ""
                    }`}
                    style={{ gridArea: `p${localIndex}` }}
                    onMouseDown={() => focusPane(globalIndex)}
                    onDragOver={(e) => {
                      if (!dragPayload) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (dragOverSlot !== globalIndex) setDragOverSlot(globalIndex);
                    }}
                    onDragLeave={() => {
                      if (dragOverSlot === globalIndex) setDragOverSlot(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnSlot(globalIndex);
                    }}
                  >
                    <p>
                      {isOver
                        ? "Lepaskan di sini untuk memindahkan terminal"
                        : "Panel kosong. Klik panel ini, lalu pilih tab atau seret terminal ke sini."}
                    </p>
                  </div>
                );
              })}

            {tabs.map((tab) => {
              const server = serverMap.get(tab.serverId);
              const bookmark = tab.bookmarkId !== null ? bookmarkMap.get(tab.bookmarkId) : undefined;
              const globalSlot = panes.slots.indexOf(tab.id);
              const onActivePage =
                globalSlot >= activePage * perPage && globalSlot < (activePage + 1) * perPage;
              const localSlot = onActivePage ? globalSlot - activePage * perPage : -1;
              const isSomeMaximized = maximizedTabId !== null && visibleIds.has(maximizedTabId);
              const isThisMaximized = isSomeMaximized && maximizedTabId === tab.id;
              const visible = isSomeMaximized ? isThisMaximized : onActivePage;
              const focused = visible && (isThisMaximized || globalSlot === panes.focused);
              const hasPaths = bookmarks.some((b) => b.server_id === tab.serverId);
              const isDraggingThis = dragPayload?.tabId === tab.id;
              const isDragOverThis =
                visible &&
                !isSomeMaximized &&
                dragPayload !== null &&
                dragPayload.tabId !== tab.id &&
                dragOverSlot === globalSlot;
              return (
                <section
                  key={tab.id}
                  className={`pane${visible ? " is-visible" : ""}${multiPane && focused ? " is-focused" : ""}${
                    broadcastMode && visible && multiPane ? " is-broadcast" : ""
                  }${isDraggingThis ? " is-dragging" : ""}${isDragOverThis ? " is-drag-over" : ""}`}
                  style={{
                    ["--srv" as string]: serverColor(server?.color ?? ""),
                    gridArea: isThisMaximized ? "pmax" : visible ? `p${localSlot}` : undefined,
                  }}
                  aria-label={tab.title}
                  aria-hidden={!visible}
                  onMouseDown={() => globalSlot !== -1 && focusPane(globalSlot)}
                  onDragOver={(e) => {
                    if (!dragPayload || !visible || isSomeMaximized || globalSlot === -1) return;
                    if (dragPayload.tabId === tab.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverSlot !== globalSlot) setDragOverSlot(globalSlot);
                  }}
                  onDragLeave={(e) => {
                    if (
                      dragOverSlot === globalSlot &&
                      !e.currentTarget.contains(e.relatedTarget as Node | null)
                    ) {
                      setDragOverSlot(null);
                    }
                  }}
                  onDrop={(e) => {
                    if (!dragPayload || !visible || isSomeMaximized || globalSlot === -1) return;
                    e.preventDefault();
                    handleDropOnSlot(globalSlot);
                  }}
                >
                  <header
                    className={`pane-head${multiPane && !isSomeMaximized ? " is-draggable" : ""}`}
                    draggable={multiPane && !isSomeMaximized}
                    onDragStart={(e) => {
                      if (!multiPane || isSomeMaximized || globalSlot === -1) {
                        e.preventDefault();
                        return;
                      }
                      const target = e.target as HTMLElement | null;
                      if (target?.closest("button")) {
                        e.preventDefault();
                        return;
                      }
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", tab.id);
                      setDragPayload({ kind: "slot", fromIndex: globalSlot, tabId: tab.id });
                    }}
                    onDragEnd={() => {
                      setDragPayload(null);
                      setDragOverSlot(null);
                    }}
                    onDoubleClick={() => {
                      if (multiPane) {
                        setMaximizedTabId((prev) => (prev === tab.id ? null : tab.id));
                      }
                    }}
                    title={
                      multiPane && !isSomeMaximized
                        ? "Seret header untuk memindahkan panel (klik ganda untuk maximize)"
                        : undefined
                    }
                  >
                    <span className={`tab-status status-dot-${tab.status}`} aria-hidden="true" />
                    <span className="pane-server">{server?.name ?? "Server dihapus"}</span>
                    <code className="pane-path">
                      {server ? `${server.username}@${server.host}` : ""}
                      {bookmark ? `:${bookmark.path}` : ""}
                    </code>
                    <span className="spacer" />
                    {hasPaths && (
                      <button
                        type="button"
                        className="icon-btn"
                        disabled={tab.status !== "connected"}
                        onClick={() => setDialog({ kind: "jump", tabId: tab.id })}
                        aria-label="Pindah path"
                        title="Pindah ke path tersimpan lain di terminal ini (Alt+J)"
                      >
                        <Icon name="jump" size={13} />
                      </button>
                    )}
                    {(tab.status === "closed" || tab.status === "error") && (
                      <button type="button" className="btn btn-small pane-btn" onClick={() => reconnectTab(tab.id)}>
                        <Icon name="refresh" size={13} /> Sambung ulang
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => controllers.current.get(tab.id)?.openSearch()}
                      aria-label="Cari di terminal"
                      title="Cari di terminal (Ctrl+F)"
                    >
                      <Icon name="search" size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => controllers.current.get(tab.id)?.copy()}
                      aria-label="Salin teks terminal"
                      title="Salin teks yang diblok, atau seluruh layar jika tidak ada yang diblok"
                    >
                      <Icon name="copy" size={13} />
                    </button>
                    {multiPane && (
                      <button
                        type="button"
                        className={`icon-btn${isThisMaximized ? " is-on" : ""}`}
                        onClick={() => setMaximizedTabId((prev) => (prev === tab.id ? null : tab.id))}
                        aria-label={isThisMaximized ? "Kembalikan ke tampilan split" : "Perbesar panel ke layar penuh"}
                        title={
                          isThisMaximized
                            ? "Kembalikan ke tampilan split (ketuk 2x header)"
                            : "Perbesar panel ini sementara (ketuk 2x header)"
                        }
                      >
                        <Icon name={isThisMaximized ? "minimize" : "maximize"} size={13} />
                      </button>
                    )}
                    {multiPane && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => closeTab(tab.id)}
                        aria-label={`Tutup ${tab.title}`}
                        title="Tutup terminal (Alt+W)"
                      >
                        <Icon name="close" size={13} />
                      </button>
                    )}
                  </header>
                  <div className="pane-body">
                    <TerminalView
                      tab={tab}
                      label={server ? `${server.username}@${server.host}` : tab.title}
                      visible={visible}
                      focused={focused}
                      fontSize={fontSize}
                      onStepFontSize={handleStepFontSize}
                      onBroadcastData={handleBroadcastData}
                      modifiers={focused ? modifiers : undefined}
                      onConsumeModifiers={resetModifiers}
                      onStatus={setTabStatus}
                      onReconnect={reconnectTab}
                      onActivity={markTerminalActivity}
                      registerSender={registerSender}
                      registerController={registerController}
                    />
                  </div>
                </section>
              );
            })}
            {!(maximizedTabId && visibleIds.has(maximizedTabId)) &&
              layoutDef.cols > 1 &&
              Array.from({ length: layoutDef.cols - 1 }).map((_, i) => {
                let leftPct = 0;
                for (let c = 0; c <= i; c++) leftPct += effectiveCols[c];
                return (
                  <div
                    key={`split-v-${i}`}
                    className={`pane-splitter-v${dragging?.type === "col" && dragging.index === i ? " is-dragging" : ""}`}
                    style={{ left: `${leftPct}%` }}
                    onPointerDown={(e) => onStartColResize(e, i)}
                    onDoubleClick={() => onResetColResize()}
                    title="Geser untuk mengubah ukuran kolom (Klik 2x untuk reset)"
                  />
                );
              })}

            {!(maximizedTabId && visibleIds.has(maximizedTabId)) &&
              layoutDef.rows > 1 &&
              Array.from({ length: layoutDef.rows - 1 }).map((_, j) => {
                let topPct = 0;
                for (let r = 0; r <= j; r++) topPct += effectiveRows[r];
                return (
                  <div
                    key={`split-h-${j}`}
                    className={`pane-splitter-h${dragging?.type === "row" && dragging.index === j ? " is-dragging" : ""}`}
                    style={{ top: `${topPct}%` }}
                    onPointerDown={(e) => onStartRowResize(e, j)}
                    onDoubleClick={() => onResetRowResize()}
                    title="Geser untuk mengubah ukuran baris (Klik 2x untuk reset)"
                  />
                );
              })}
          </div>
        ) : workspaceMode === "terminal" ? (
          <div className="welcome">
            {servers.length === 0 ? (
              <>
                <h1>Satu tempat untuk semua server Anda</h1>
                <p>Tambahkan server lewat kredensial SSH, lalu simpan folder proyek supaya bisa dibuka sekali klik.</p>
                <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: "server", server: null })}>
                  <Icon name="plus" size={14} /> Tambah server pertama
                </button>
              </>
            ) : (
              <>
                <h1>Mau kerja di mana sekarang?</h1>
                <p>Klik path yang sering digunakan di bawah, kelola file server dengan File Manager (Cockpit), atau pilih server di sidebar.</p>

                {homeTargetServer && (
                  <div className="welcome-hero-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => openTab(homeTargetServer.id, null, false)}
                    >
                      <Icon name="terminal" size={14} /> Buka Terminal ({homeTargetServer.name})
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => openFileManager(homeTargetServer.id, "~")}
                    >
                      <Icon name="folder" size={14} /> File Manager Cockpit ({homeTargetServer.name})
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => openContainers(homeTargetServer.id)}
                    >
                      <Icon name="box" size={14} /> Containers ({homeTargetServer.name})
                    </button>
                  </div>
                )}

                {rankedBookmarks.length > 0 && (
                  <section className="welcome-section">
                    <div className="welcome-section-head">
                      <h2 className="welcome-section-title">Path Tersimpan & Sering Digunakan</h2>
                      {homeTargetServer && (
                        <button
                          type="button"
                          className="btn btn-small"
                          onClick={() => setDialog({ kind: "bookmark", bookmark: null, serverId: homeTargetServer.id })}
                        >
                          <Icon name="plus" size={14} /> Simpan path baru
                        </button>
                      )}
                    </div>
                    <div className="quick-grid">
                      {rankedBookmarks.slice(0, 12).map((bm) => {
                        const server = serverMap.get(bm.server_id);
                        if (!server) return null;
                        return (
                          <button
                            key={bm.id}
                            type="button"
                            className="quick"
                            style={{ ["--srv" as string]: serverColor(server.color) }}
                            onClick={() => openTab(server.id, bm.id, false)}
                          >
                            <div className="quick-head">
                              <span className="quick-name">{bm.name}</span>
                              {bm.useCount > 0 && (
                                <span className="quick-badge" title={`Dibuka ${bm.useCount} kali`}>
                                  {bm.useCount}×
                                </span>
                              )}
                            </div>
                            <span className="quick-server">{server.name}</span>
                            <code className="quick-path">{bm.path}</code>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {homeTargetServer && (
                  <section className="welcome-section">
                    <div className="welcome-section-head">
                      <h2 className="welcome-section-title">Path Populer Server</h2>
                      {servers.length > 1 ? (
                        <label className="welcome-server-picker">
                          <span>Server:</span>
                          <select
                            value={homeTargetServer.id}
                            onChange={(e) => setSelectedServerId(Number(e.target.value))}
                          >
                            {servers.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({s.username}@{s.host})
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <span className="welcome-server-label">
                          {homeTargetServer.name} ({homeTargetServer.username}@{homeTargetServer.host})
                        </span>
                      )}
                    </div>
                    <div className="quick-grid quick-grid-presets">
                      {COMMON_SERVER_PATHS.map((preset) => (
                        <button
                          key={preset.path}
                          type="button"
                          className="quick quick-preset"
                          style={{ ["--srv" as string]: serverColor(homeTargetServer.color) }}
                          onClick={() => void openOrCreatePresetPath(homeTargetServer.id, preset.name, preset.path)}
                        >
                          <span className="quick-name">{preset.name}</span>
                          <span className="quick-server">{preset.description}</span>
                          <code className="quick-path">{preset.path}</code>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
            <dl className="shortcuts">
              <div><dt>Alt+P</dt><dd>Lompat ke proyek</dd></div>
              <div><dt>Alt+J</dt><dd>Pindah path di terminal ini</dd></div>
              <div><dt>Alt+Shift+Kanan / Kiri</dt><dd>Tab berikutnya / sebelumnya</dd></div>
              <div><dt>Alt+Shift+Bawah / Atas</dt><dd>Panel berikutnya / sebelumnya</dd></div>
              <div><dt>Alt+T</dt><dd>Duplikat tab</dd></div>
              <div><dt>Alt+W</dt><dd>Tutup tab</dd></div>
              <div><dt>Alt+= / Alt+- / Alt+0</dt><dd>Besarkan / kecilkan / reset huruf</dd></div>
              <div><dt>Ctrl+C</dt><dd>Salin teks terseleksi</dd></div>
              <div><dt>Ctrl+V</dt><dd>Tempel</dd></div>
            </dl>
          </div>
        ) : null}
        {workspaceMode === "terminal" && tabs.length > 0 && (
          <MobileKeyBar
            disabled={!activeTab || activeTab.status !== "connected"}
            modifiers={modifiers}
            hasJumpPaths={activeTabHasPaths}
            fontSize={fontSize}
            snippets={snippets}
            onStepFontSize={handleStepFontSize}
            onResetFontSize={handleResetFontSize}
            onToggleCtrl={() => setModifiers((prev) => ({ ...prev, ctrl: !prev.ctrl }))}
            onToggleAlt={() => setModifiers((prev) => ({ ...prev, alt: !prev.alt }))}
            onSpecialKey={handleSpecialKey}
            onSendCommand={handleSendCommand}
            onOpenFiles={() => openFileManager()}
            onOpenPalette={() => setDialog({ kind: "palette" })}
            onOpenJump={() => activeTab && setDialog({ kind: "jump", tabId: activeTab.id })}
            onPasteText={(text) => activeId && controllers.current.get(activeId)?.pasteText(text)}
            onUploadImages={(files) => activeId && controllers.current.get(activeId)?.pasteFiles(files)}
          />
        )}
      </main>

      {dialog?.kind === "server" && (
        <ServerForm
          server={dialog.server}
          initialValues={dialog.initialValues}
          groups={groups}
          onClose={() => setDialog(null)}
          onSaved={(saved) => {
            setDialog(null);
            setSelectedServerId(saved.id);
            void reload();
          }}
        />
      )}
      {dialog?.kind === "bookmark" && (
        <BookmarkForm
          servers={servers}
          bookmark={dialog.bookmark}
          serverId={dialog.serverId}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            void reload();
          }}
        />
      )}
      {dialog?.kind === "confirm" && (
        <ConfirmDialog
          title={dialog.title}
          message={dialog.message}
          confirmLabel={dialog.confirmLabel}
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            const { action } = dialog;
            setDialog(null);
            action().catch((err: unknown) => setLoadError(errorMessage(err)));
          }}
        />
      )}
      {dialog?.kind === "change-pin" && (
        <ChangePin
          onClose={() => setDialog(null)}
          idleLockMinutes={idleLockMinutes}
          onChangeIdleLockMinutes={handleChangeIdleLockMinutes}
        />
      )}
      {dialog?.kind === "backup" && (
        <ConfigBackupDialog
          onClose={() => setDialog(null)}
          onImportSuccess={() => void reload()}
          onOpenCloudSync={() => setDialog({ kind: "sync" })}
        />
      )}
      {dialog?.kind === "sync" && (
        <CloudflareSyncModal
          onClose={() => setDialog(null)}
          onSyncSuccess={() => void reload()}
        />
      )}
      {dialog?.kind === "update" && <UpdateModal onClose={() => setDialog(null)} />}
      {dialog?.kind === "palette" && (
        <CommandPalette
          servers={servers}
          bookmarks={bookmarks}
          onPick={(serverId, bookmarkId) => openTab(serverId, bookmarkId, false)}
          onOpenDatabase={() => openDatabase()}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "jump" && jumpTab && (
        <CommandPalette
          servers={servers}
          bookmarks={bookmarks}
          onlyServerId={jumpTab.serverId}
          title={`Pindah path di ${jumpTab.title}`}
          placeholder="Ketik nama atau path tujuan"
          onPick={(_serverId, bookmarkId) => {
            const target = bookmarkId !== null ? bookmarkMap.get(bookmarkId) : undefined;
            if (target) jumpToPath(jumpTab.id, target);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
