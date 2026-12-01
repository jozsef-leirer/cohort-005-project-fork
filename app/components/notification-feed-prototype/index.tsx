/**
 * PROTOTYPE — throwaway. Do not promote this code; rewrite the winner.
 *
 * Question: what does the Notification Feed look like, and where does its
 * entry point live, in a layout that has a 224px sidebar and no top bar?
 * (Wayfinder ticket #9.)
 *
 * Three structurally different variants, switchable with `?feed=A|B|C` on any
 * route inside the app layout, with `?state=` choosing the data scenario.
 * Each variant draws its own sidebar column over the real one, so placement is
 * judged against the real app rather than in a vacuum.
 */

import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import {
  Bell,
  BellOff,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CornerUpLeft,
  GraduationCap,
  MessageSquare,
  Moon,
  Receipt,
  Shield,
  Sun,
  UserCog,
} from "lucide-react";
import { cn } from "~/lib/utils";
import {
  NAMED_ACTOR,
  SCENARIOS,
  dayBucket,
  groupSummary,
  relativeTime,
  toFeedItems,
  unreadCount,
  type FeedItem,
  type MockNotification,
  type NotificationType,
  type ScenarioKey,
} from "./data";

const VARIANTS = ["A", "B", "C", "D"] as const;
type VariantKey = (typeof VARIANTS)[number];

const VARIANT_NAMES: Record<VariantKey, string> = {
  A: "Bell in the sidebar header → popover",
  B: "Nav item → full /notifications page",
  C: "Ambient tray above the user block",
  D: "A's popover, B's rows",
};

const TYPE_ICON: Record<NotificationType, React.ReactNode> = {
  "refund-request-raised": <Receipt className="size-4" />,
  "refund-request-approved": <Receipt className="size-4" />,
  "refund-request-declined": <Receipt className="size-4" />,
  "discussion-question-asked": <MessageSquare className="size-4" />,
  "discussion-question-replied": <CornerUpLeft className="size-4" />,
  "course-status-changed-by-staff": <GraduationCap className="size-4" />,
  "role-changed-by-staff": <UserCog className="size-4" />,
};

/* ------------------------------------------------------------------ */
/* Shared bits: the host chrome, not the design under test             */
/* ------------------------------------------------------------------ */

function PlatformMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary",
        className
      )}
      title="Cadence"
    >
      <Shield className="size-4" />
    </div>
  );
}

function RowAvatar({ n }: { n: MockNotification }) {
  if (!NAMED_ACTOR[n.type] || !n.actorAvatarUrl) return <PlatformMark />;
  return (
    <img
      src={n.actorAvatarUrl}
      alt=""
      className="size-8 shrink-0 rounded-full object-cover"
    />
  );
}

function StackedAvatars({ item }: { item: FeedItem }) {
  const shown = item.rows.slice(0, 3);
  return (
    <div className="flex shrink-0 -space-x-2">
      {shown.map((r) => (
        <img
          key={r.id}
          src={r.actorAvatarUrl ?? ""}
          alt=""
          className="size-8 rounded-full object-cover ring-2 ring-popover"
        />
      ))}
    </div>
  );
}

/** A faked-up sidebar column drawn over the real one. Slots are the point. */
function SidebarShell({
  headerExtra,
  navExtra,
  aboveUser,
  children,
}: {
  headerExtra?: React.ReactNode;
  navExtra?: React.ReactNode;
  aboveUser?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const nav = ["Browse Courses", "Dashboard", "Questions", "Team"];
  // The real sidebar's dark-mode toggle is underneath this overlay, so the
  // prototype has to carry its own or the variants can't be judged in dark.
  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);
  function toggleDarkMode() {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("cadence-theme", next ? "dark" : "light");
    } catch {}
  }
  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-56 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
        <span className="text-lg font-bold tracking-tight">Cadence</span>
        {headerExtra}
      </div>
      <nav className="flex-1 space-y-1 p-3">
        {nav.map((label) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/70"
          >
            <span className="size-4 rounded-sm bg-sidebar-foreground/20" />
            {label}
          </div>
        ))}
        {navExtra}
      </nav>
      {aboveUser}
      <div className="space-y-1 border-t border-sidebar-border p-3">
        <button
          onClick={toggleDarkMode}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          {isDark ? "Light Mode" : "Dark Mode"}
        </button>
        <div className="flex items-center gap-3 rounded-md px-3 py-2">
          <img
            src="https://api.dicebear.com/9.x/avataaars/svg?seed=ava-nakamura"
            alt=""
            className="size-8 rounded-full"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">Ava Nakamura</div>
            <div className="truncate text-xs text-sidebar-foreground/50">
              student · team admin
            </div>
          </div>
        </div>
      </div>
      {children}
    </aside>
  );
}

function Badge({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold tabular-nums text-white",
        className
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function EmptyState({ compact }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 text-center",
        compact ? "px-6 py-12" : "px-6 py-24"
      )}
    >
      <BellOff className="size-6 text-muted-foreground/60" />
      <p className="text-sm font-medium">You're all caught up</p>
      <p className="max-w-56 text-xs text-muted-foreground">
        Replies to your questions and decisions on your refund requests show up
        here.
      </p>
    </div>
  );
}

function RowSkeleton({ wide }: { wide?: boolean }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <div className="size-8 shrink-0 animate-pulse rounded-full bg-muted" />
      <div className="flex-1 space-y-2">
        <div
          className={cn(
            "h-3 animate-pulse rounded bg-muted",
            wide ? "w-2/3" : "w-full"
          )}
        />
        <div className="h-3 w-24 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Feed state — read marking is local and in-memory                    */
/* ------------------------------------------------------------------ */

function useFeed(scenario: ScenarioKey) {
  const [rows, setRows] = useState<MockNotification[]>(
    () => SCENARIOS[scenario].rows
  );
  useEffect(() => setRows(SCENARIOS[scenario].rows), [scenario]);

  function openItem(item: FeedItem) {
    const ids = new Set(item.rows.map((r) => r.id));
    setRows((prev) =>
      prev.map((r) =>
        ids.has(r.id) && !r.readAt
          ? { ...r, readAt: new Date().toISOString() }
          : r
      )
    );
  }
  function markAll() {
    setRows((prev) =>
      prev.map((r) =>
        r.readAt ? r : { ...r, readAt: new Date().toISOString() }
      )
    );
  }
  return {
    rows,
    items: toFeedItems(rows),
    unread: unreadCount(rows),
    loading: SCENARIOS[scenario].loading,
    openItem,
    markAll,
  };
}

/* ------------------------------------------------------------------ */
/* Variant A — bell in the sidebar header, popover panel               */
/* ------------------------------------------------------------------ */

function VariantA({ scenario }: { scenario: ScenarioKey }) {
  const { items, unread, loading, openItem, markAll } = useFeed(scenario);
  const [open, setOpen] = useState(true);

  return (
    <>
      <SidebarShell
        headerExtra={
          <button
            onClick={() => setOpen((o) => !o)}
            className={cn(
              "relative rounded-md p-1.5 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              open && "bg-sidebar-accent text-sidebar-accent-foreground"
            )}
          >
            <Bell className="size-4" />
            {unread > 0 && (
              <Badge count={unread} className="absolute -right-1 -top-1" />
            )}
          </button>
        }
      />
      {open && (
        <div className="fixed left-[15rem] top-3 z-50 flex max-h-[80vh] w-96 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">Notifications</span>
              <Badge count={unread} />
            </div>
            {unread > 0 && (
              <button
                onClick={markAll}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <>
                <RowSkeleton />
                <RowSkeleton wide />
                <RowSkeleton />
              </>
            ) : items.length === 0 ? (
              <EmptyState compact />
            ) : (
              items.map((item) => (
                <button
                  key={item.head.id}
                  onClick={() => openItem(item)}
                  className={cn(
                    "flex w-full items-start gap-3 border-b px-4 py-3 text-left last:border-b-0 hover:bg-accent/60",
                    !item.head.readAt && "bg-primary/[0.04] dark:bg-primary/10"
                  )}
                >
                  {item.rows.length > 1 ? (
                    <StackedAvatars item={item} />
                  ) : (
                    <RowAvatar n={item.head} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-sm leading-snug",
                        !item.head.readAt
                          ? "text-foreground"
                          : "text-muted-foreground"
                      )}
                    >
                      {item.rows.length > 1 ? groupSummary(item) : item.head.body}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.rows.length > 1 && (
                        <span className="mr-2 rounded-full bg-muted px-1.5 py-0.5 font-medium">
                          {item.rows.length} replies
                        </span>
                      )}
                      {relativeTime(item.head.createdAt)}
                    </p>
                  </div>
                  {!item.head.readAt && (
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                  )}
                </button>
              ))
            )}
          </div>
          <div className="border-t px-4 py-2 text-center">
            <span className="text-xs text-muted-foreground hover:text-foreground">
              View all notifications
            </span>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Variant B — a nav item, and a full page in the main area            */
/* ------------------------------------------------------------------ */

function VariantB({ scenario }: { scenario: ScenarioKey }) {
  const { items, unread, loading, openItem, markAll } = useFeed(scenario);

  let lastBucket = "";
  return (
    <>
      <SidebarShell
        navExtra={
          <div className="flex items-center gap-3 rounded-md bg-sidebar-accent px-3 py-2 text-sm font-medium text-sidebar-accent-foreground">
            <Bell className="size-4" />
            <span className="flex-1">Notifications</span>
            <Badge count={unread} />
          </div>
        }
      />
      <div className="fixed inset-y-0 left-56 right-0 z-30 overflow-y-auto bg-background">
        <div className="mx-auto max-w-3xl px-8 py-10">
          <div className="mb-8 flex items-end justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Notifications
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {unread} unread
              </p>
            </div>
            {unread > 0 && (
              <button
                onClick={markAll}
                className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
              >
                <Check className="size-4" />
                Mark all as read
              </button>
            )}
          </div>

          {loading ? (
            <div className="space-y-2">
              <RowSkeleton wide />
              <RowSkeleton />
              <RowSkeleton wide />
              <RowSkeleton />
            </div>
          ) : items.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-1">
              {items.map((item) => {
                const bucket = dayBucket(item.head.createdAt);
                const header = bucket !== lastBucket ? bucket : null;
                lastBucket = bucket;
                return (
                  <div key={item.head.id}>
                    {header && (
                      <h2 className="px-1 pb-2 pt-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {header}
                      </h2>
                    )}
                    <button
                      onClick={() => openItem(item)}
                      className={cn(
                        "flex w-full items-start gap-4 rounded-lg border-l-2 px-4 py-4 text-left transition-colors hover:bg-accent/50",
                        item.head.readAt
                          ? "border-transparent"
                          : "border-primary bg-primary/[0.04] dark:bg-primary/10"
                      )}
                    >
                      <div
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-md",
                          item.head.readAt
                            ? "bg-muted text-muted-foreground"
                            : "bg-primary/10 text-primary dark:bg-primary/20"
                        )}
                      >
                        {TYPE_ICON[item.head.type]}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "text-sm leading-snug",
                            item.head.readAt
                              ? "text-muted-foreground"
                              : "font-medium"
                          )}
                        >
                          {item.rows.length > 1
                            ? groupSummary(item)
                            : item.head.body}
                        </p>
                        <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{relativeTime(item.head.createdAt)}</span>
                          {item.rows.length > 1 && (
                            <span className="rounded-full bg-muted px-1.5 py-0.5 font-medium">
                              {item.rows.length} replies
                            </span>
                          )}
                          <span className="truncate opacity-60">
                            {item.head.href}
                          </span>
                        </p>
                      </div>
                      {item.rows.length > 1 ? (
                        <StackedAvatars item={item} />
                      ) : (
                        <RowAvatar n={item.head} />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Variant C — ambient tray pinned above the user block                */
/* ------------------------------------------------------------------ */

function VariantC({ scenario }: { scenario: ScenarioKey }) {
  const { items, unread, loading, openItem, markAll } = useFeed(scenario);
  const [expanded, setExpanded] = useState(false);
  const peek = items.filter((i) => !i.head.readAt).slice(0, 2);

  return (
    <SidebarShell
      aboveUser={
        <div className="border-t border-sidebar-border p-3">
          <button
            onClick={() => setExpanded((e) => !e)}
            className="mb-2 flex w-full items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50 hover:text-sidebar-foreground"
          >
            <Bell className="size-3" />
            <span className="flex-1 text-left">Notifications</span>
            {unread > 0 && (
              <span className="tabular-nums text-sidebar-foreground/70">
                {unread}
              </span>
            )}
            <ChevronUp
              className={cn("size-3 transition-transform", expanded && "rotate-180")}
            />
          </button>
          {loading ? (
            <div className="space-y-2 px-1">
              <div className="h-3 w-full animate-pulse rounded bg-sidebar-accent" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-sidebar-accent" />
            </div>
          ) : peek.length === 0 ? (
            <p className="px-1 text-xs text-sidebar-foreground/40">
              Nothing new.
            </p>
          ) : (
            <div className="space-y-1">
              {peek.map((item) => (
                <button
                  key={item.head.id}
                  onClick={() => openItem(item)}
                  className="flex w-full items-start gap-2 rounded-md px-1 py-1.5 text-left hover:bg-sidebar-accent"
                >
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="line-clamp-2 text-xs leading-snug text-sidebar-foreground/80">
                    {item.rows.length > 1 ? groupSummary(item) : item.head.body}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      }
    >
      {expanded && (
        <div className="absolute inset-x-0 bottom-0 top-14 z-50 flex flex-col border-t border-sidebar-border bg-sidebar">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm font-semibold">All notifications</span>
            <button
              onClick={markAll}
              className="text-xs text-sidebar-foreground/50 hover:text-sidebar-foreground"
            >
              Mark all read
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {items.length === 0 ? (
              <EmptyState compact />
            ) : (
              items.map((item) => (
                <button
                  key={item.head.id}
                  onClick={() => openItem(item)}
                  className="flex w-full items-start gap-2 px-4 py-2.5 text-left hover:bg-sidebar-accent"
                >
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      item.head.readAt ? "bg-transparent" : "bg-primary"
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block text-xs leading-snug",
                        item.head.readAt
                          ? "text-sidebar-foreground/45"
                          : "text-sidebar-foreground/90"
                      )}
                    >
                      {item.rows.length > 1 ? groupSummary(item) : item.head.body}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-sidebar-foreground/40">
                      {item.rows.length > 1 && `${item.rows.length} replies · `}
                      {relativeTime(item.head.createdAt)}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
          <button
            onClick={() => setExpanded(false)}
            className="border-t border-sidebar-border px-4 py-2 text-xs text-sidebar-foreground/50 hover:text-sidebar-foreground"
          >
            Close
          </button>
        </div>
      )}
    </SidebarShell>
  );
}


/* ------------------------------------------------------------------ */
/* Variant D — A's bell + popover, carrying B's richer rows            */
/* ------------------------------------------------------------------ */

function VariantD({ scenario }: { scenario: ScenarioKey }) {
  const { items, unread, loading, openItem, markAll } = useFeed(scenario);
  const [open, setOpen] = useState(true);

  let lastBucket = "";
  return (
    <>
      <SidebarShell
        headerExtra={
          <button
            onClick={() => setOpen((o) => !o)}
            className={cn(
              "relative rounded-md p-1.5 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              open && "bg-sidebar-accent text-sidebar-accent-foreground"
            )}
          >
            <Bell className="size-4" />
            {unread > 0 && (
              <Badge count={unread} className="absolute -right-1 -top-1" />
            )}
          </button>
        }
      />
      {open && (
        <div className="fixed left-[15rem] top-3 z-50 flex max-h-[80vh] w-[26rem] flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">Notifications</span>
              <Badge count={unread} />
            </div>
            {unread > 0 && (
              <button
                onClick={markAll}
                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <Check className="size-3" />
                Mark all read
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-1.5">
            {loading ? (
              <>
                <RowSkeleton />
                <RowSkeleton wide />
                <RowSkeleton />
              </>
            ) : items.length === 0 ? (
              <EmptyState compact />
            ) : (
              items.map((item) => {
                const bucket = dayBucket(item.head.createdAt);
                const header = bucket !== lastBucket ? bucket : null;
                lastBucket = bucket;
                return (
                  <div key={item.head.id}>
                    {header && (
                      <h2 className="sticky top-0 z-10 bg-popover px-2.5 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground first:pt-1">
                        {header}
                      </h2>
                    )}
                    <button
                      onClick={() => openItem(item)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-lg border-l-2 px-2.5 py-2.5 text-left transition-colors hover:bg-accent/50",
                        item.head.readAt
                          ? "border-transparent"
                          : "border-primary bg-primary/[0.04] dark:bg-primary/10"
                      )}
                    >
                      <div
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-md",
                          item.head.readAt
                            ? "bg-muted text-muted-foreground"
                            : "bg-primary/10 text-primary dark:bg-primary/20"
                        )}
                      >
                        {TYPE_ICON[item.head.type]}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "text-sm leading-snug",
                            item.head.readAt
                              ? "text-muted-foreground"
                              : "font-medium"
                          )}
                        >
                          {item.rows.length > 1
                            ? groupSummary(item)
                            : item.head.body}
                        </p>
                        <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="shrink-0">
                            {relativeTime(item.head.createdAt)}
                          </span>
                          {item.rows.length > 1 && (
                            <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 font-medium">
                              {item.rows.length} replies
                            </span>
                          )}
                          {NAMED_ACTOR[item.head.type] &&
                            item.rows.length === 1 &&
                            item.head.actorAvatarUrl && (
                              <img
                                src={item.head.actorAvatarUrl}
                                alt=""
                                className="size-4 shrink-0 rounded-full object-cover"
                              />
                            )}
                          {item.rows.length > 1 && (
                            <span className="flex shrink-0 -space-x-1.5">
                              {item.rows.slice(0, 3).map((r) => (
                                <img
                                  key={r.id}
                                  src={r.actorAvatarUrl ?? ""}
                                  alt=""
                                  className="size-4 rounded-full object-cover ring-2 ring-popover"
                                />
                              ))}
                            </span>
                          )}
                        </p>
                      </div>
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t px-4 py-2 text-center">
            <span className="text-xs text-muted-foreground hover:text-foreground">
              View all notifications
            </span>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Switcher                                                            */
/* ------------------------------------------------------------------ */

function Switcher({
  variant,
  scenario,
  onVariant,
  onScenario,
}: {
  variant: VariantKey;
  scenario: ScenarioKey;
  onVariant: (v: VariantKey) => void;
  onScenario: (s: ScenarioKey) => void;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = document.activeElement;
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLElement && el.isContentEditable)
      )
        return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const i = VARIANTS.indexOf(variant);
      const next =
        e.key === "ArrowRight"
          ? VARIANTS[(i + 1) % VARIANTS.length]!
          : VARIANTS[(i - 1 + VARIANTS.length) % VARIANTS.length]!;
      onVariant(next);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [variant, onVariant]);

  const i = VARIANTS.indexOf(variant);
  return (
    <div className="fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-full border border-dashed border-yellow-500/60 bg-yellow-50 px-2 py-1.5 text-yellow-950 shadow-lg dark:bg-yellow-950 dark:text-yellow-50">
      <button
        onClick={() => onVariant(VARIANTS[(i - 1 + VARIANTS.length) % VARIANTS.length]!)}
        className="rounded-full p-1 hover:bg-yellow-500/20"
      >
        <ChevronLeft className="size-4" />
      </button>
      <span className="px-1 text-xs font-medium">
        {variant} ({VARIANT_NAMES[variant]})
      </span>
      <button
        onClick={() => onVariant(VARIANTS[(i + 1) % VARIANTS.length]!)}
        className="rounded-full p-1 hover:bg-yellow-500/20"
      >
        <ChevronRight className="size-4" />
      </button>
      <select
        value={scenario}
        onChange={(e) => onScenario(e.target.value as ScenarioKey)}
        className="rounded-full border border-yellow-500/40 bg-transparent px-2 py-0.5 text-xs"
      >
        {Object.entries(SCENARIOS).map(([key, s]) => (
          <option key={key} value={key}>
            {s.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function NotificationFeedPrototype() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("feed");
  if (!import.meta.env.DEV || !raw) return null;

  const variant = (VARIANTS as readonly string[]).includes(raw)
    ? (raw as VariantKey)
    : "A";
  const scenarioRaw = params.get("state") ?? "default";
  const scenario = (
    scenarioRaw in SCENARIOS ? scenarioRaw : "default"
  ) as ScenarioKey;

  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  return (
    <>
      {variant === "A" && <VariantA key={scenario} scenario={scenario} />}
      {variant === "B" && <VariantB key={scenario} scenario={scenario} />}
      {variant === "C" && <VariantC key={scenario} scenario={scenario} />}
      {variant === "D" && <VariantD key={scenario} scenario={scenario} />}
      <Switcher
        variant={variant}
        scenario={scenario}
        onVariant={(v) => set("feed", v)}
        onScenario={(s) => set("state", s)}
      />
    </>
  );
}
