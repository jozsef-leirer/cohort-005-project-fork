/**
 * PROTOTYPE — throwaway. Mock data for the Notification Feed prototype.
 *
 * Shaped exactly like the row decided in "What the Notification row stores"
 * (issue #14): a frozen `body` sentence plus the structure behind it. Nothing
 * here touches the database — the `notifications` table does not exist yet.
 *
 * Names, courses and lessons are lifted from the real seed so the density is
 * honest. The Read rows are MOCKED: issue #13 decided every seeded row is
 * Unread, so the Read treatment has nothing real to render against.
 */

export type NotificationType =
  | "refund-request-raised"
  | "refund-request-approved"
  | "refund-request-declined"
  | "discussion-question-asked"
  | "discussion-question-replied"
  | "course-status-changed-by-staff"
  | "role-changed-by-staff";

/** Issue #12: collapsibility is a per-Type flag, not a global rule. */
export const COLLAPSIBLE: Record<NotificationType, boolean> = {
  "refund-request-raised": false,
  "refund-request-approved": false,
  "refund-request-declined": false,
  "discussion-question-asked": false,
  "discussion-question-replied": true,
  "course-status-changed-by-staff": false,
  "role-changed-by-staff": false,
};

/** Catalogue rule 5: staff speak as the platform, people speak as themselves. */
export const NAMED_ACTOR: Record<NotificationType, boolean> = {
  "refund-request-raised": true,
  "refund-request-approved": false,
  "refund-request-declined": false,
  "discussion-question-asked": true,
  "discussion-question-replied": true,
  "course-status-changed-by-staff": false,
  "role-changed-by-staff": false,
};

export interface MockNotification {
  id: number;
  type: NotificationType;
  actorName: string | null;
  actorAvatarUrl: string | null;
  subjectType: "refund_request" | "comment" | "course" | "user";
  subjectId: number;
  href: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

function ago(minutes: number) {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

const avatar = (seed: string) =>
  `https://api.dicebear.com/9.x/avataaars/svg?seed=${seed}`;

const MIN = 1;
const HOUR = 60;
const DAY = 60 * 24;

/**
 * A role-mixed feed: a Student who is also a Team Admin, so refund Types
 * (staff-voiced) sit next to discussion Types (named actor), and a course
 * status change sits next to a role change.
 */
const BASE: MockNotification[] = [
  {
    id: 501,
    type: "discussion-question-replied",
    actorName: "Olivia Martinez",
    actorAvatarUrl: avatar("olivia"),
    subjectType: "comment",
    subjectId: 31,
    href: "/courses/introduction-to-typescript/lessons/13#comment-61",
    body: "Olivia Martinez replied to your question on Type Guards and Narrowing.",
    readAt: null,
    createdAt: ago(7 * MIN),
  },
  {
    id: 500,
    type: "discussion-question-replied",
    actorName: "Emma Wilson",
    actorAvatarUrl: avatar("emma"),
    subjectType: "comment",
    subjectId: 31,
    href: "/courses/introduction-to-typescript/lessons/13#comment-60",
    body: "Emma Wilson replied to your question on Type Guards and Narrowing.",
    readAt: null,
    createdAt: ago(40 * MIN),
  },
  {
    id: 499,
    type: "discussion-question-replied",
    actorName: "Sarah Chen",
    actorAvatarUrl: avatar("sarah"),
    subjectType: "comment",
    subjectId: 31,
    href: "/courses/introduction-to-typescript/lessons/13#comment-59",
    body: "Sarah Chen replied to your question on Type Guards and Narrowing.",
    readAt: null,
    createdAt: ago(2 * HOUR),
  },
  {
    id: 498,
    type: "discussion-question-replied",
    actorName: "Ava Nakamura",
    actorAvatarUrl: avatar("ava-nakamura"),
    subjectType: "comment",
    subjectId: 31,
    href: "/courses/introduction-to-typescript/lessons/13#comment-58",
    body: "Ava Nakamura replied to your question on Type Guards and Narrowing.",
    readAt: null,
    createdAt: ago(5 * HOUR),
  },
  {
    id: 497,
    type: "discussion-question-replied",
    actorName: "Noah Blackwood",
    actorAvatarUrl: avatar("noah-blackwood"),
    subjectType: "comment",
    subjectId: 31,
    href: "/courses/introduction-to-typescript/lessons/13#comment-57",
    body: "Noah Blackwood replied to your question on Type Guards and Narrowing.",
    readAt: null,
    createdAt: ago(9 * HOUR),
  },
  {
    id: 496,
    type: "refund-request-approved",
    actorName: "Alex Rivera",
    actorAvatarUrl: avatar("alex"),
    subjectType: "refund_request",
    subjectId: 7,
    href: "/team",
    body: "Your refund request for Shipping with Docker and Kubernetes was approved.",
    readAt: null,
    createdAt: ago(1 * DAY + 3 * HOUR),
  },
  {
    id: 495,
    type: "discussion-question-replied",
    actorName: "Sarah Chen",
    actorAvatarUrl: avatar("sarah"),
    subjectType: "comment",
    subjectId: 24,
    href: "/courses/introduction-to-typescript/lessons/9#comment-55",
    body: "Sarah Chen replied to your question on Generics Basics.",
    readAt: null,
    createdAt: ago(1 * DAY + 9 * HOUR),
  },
  {
    id: 494,
    type: "role-changed-by-staff",
    actorName: "Alex Rivera",
    actorAvatarUrl: avatar("alex"),
    subjectType: "user",
    subjectId: 11,
    href: "/settings",
    body: "A Platform Admin changed your role to instructor.",
    readAt: null,
    createdAt: ago(2 * DAY + 4 * HOUR),
  },
  {
    id: 493,
    type: "discussion-question-asked",
    actorName: "James Park",
    actorAvatarUrl: avatar("james"),
    subjectType: "comment",
    subjectId: 18,
    href: "/courses/introduction-to-typescript/lessons/2#comment-18",
    body: "James Park asked a question on Installing and Configuring TypeScript.",
    readAt: null,
    createdAt: ago(3 * DAY),
  },
  {
    id: 492,
    type: "course-status-changed-by-staff",
    actorName: "Alex Rivera",
    actorAvatarUrl: avatar("alex"),
    subjectType: "course",
    subjectId: 4,
    href: "/instructor/4",
    body: "A Platform Admin published Practical Data Visualisation.",
    readAt: null,
    createdAt: ago(5 * DAY),
  },
  {
    id: 491,
    type: "refund-request-raised",
    actorName: "Liam Thompson",
    actorAvatarUrl: avatar("liam"),
    subjectType: "refund_request",
    subjectId: 3,
    href: "/admin/refunds?status=open",
    body: "Liam Thompson requested a refund on Building REST APIs with Node.js.",
    readAt: null,
    createdAt: ago(8 * DAY),
  },
  {
    id: 490,
    type: "refund-request-declined",
    actorName: "Alex Rivera",
    actorAvatarUrl: avatar("alex"),
    subjectType: "refund_request",
    subjectId: 2,
    href: "/settings",
    body: "Your refund request for Design Systems with Tailwind was declined.",
    readAt: null,
    createdAt: ago(12 * DAY),
  },
];

/** MOCKED Read rows — the seed ships none (issue #13). */
function withReadRows(rows: MockNotification[]): MockNotification[] {
  return rows.map((n, i) =>
    i >= 3 ? { ...n, readAt: ago(30 * MIN) } : n
  );
}

function manyRows(): MockNotification[] {
  const lessons = [
    "Primitive Types",
    "Arrays and Tuples",
    "Union and Intersection Types",
    "Function Types",
    "Generics Basics",
    "Utility Types",
    "Mapped Types",
  ];
  const people = [
    ["Emma Wilson", "emma"],
    ["James Park", "james"],
    ["Olivia Martinez", "olivia"],
    ["Sophia Davis", "sophia"],
    ["Ava Nakamura", "ava-nakamura"],
  ];
  const generated: MockNotification[] = [];
  for (let i = 0; i < 100; i++) {
    const [name, seed] = people[i % people.length]!;
    const lesson = lessons[i % lessons.length]!;
    generated.push({
      id: 400 - i,
      type: "discussion-question-asked",
      actorName: name,
      actorAvatarUrl: avatar(seed),
      subjectType: "comment",
      subjectId: 1000 + i,
      href: `/courses/introduction-to-typescript/lessons/4#comment-${1000 + i}`,
      body: `${name} asked a question on ${lesson}.`,
      readAt: i > 18 ? ago(i * HOUR) : null,
      createdAt: ago(i * 3 * HOUR + 11 * MIN),
    });
  }
  return [...BASE.slice(0, 6), ...generated];
}

export type ScenarioKey = "default" | "read" | "empty" | "loading" | "many";

export const SCENARIOS: Record<
  ScenarioKey,
  { label: string; rows: MockNotification[]; loading: boolean }
> = {
  default: { label: "All unread (as seeded)", rows: BASE, loading: false },
  read: { label: "Read + unread mixed", rows: withReadRows(BASE), loading: false },
  empty: { label: "Empty feed", rows: [], loading: false },
  loading: { label: "Loading", rows: [], loading: true },
  many: { label: "A hundred-odd", rows: manyRows(), loading: false },
};

/* ------------------------------------------------------------------ */
/* Collapsing — issue #12: an adjacent run sharing Recipient, Type,    */
/* Subject and read state, computed over the page the loader fetched.  */
/* ------------------------------------------------------------------ */

export interface FeedItem {
  /** The newest row in the run; its frozen sentence is what a single row shows. */
  head: MockNotification;
  /** Every row in the run, newest first. Length 1 means "not a group". */
  rows: MockNotification[];
}

export function toFeedItems(rows: MockNotification[]): FeedItem[] {
  const items: FeedItem[] = [];
  for (const row of rows) {
    const last = items[items.length - 1];
    const sameRun =
      last &&
      COLLAPSIBLE[row.type] &&
      last.head.type === row.type &&
      last.head.subjectType === row.subjectType &&
      last.head.subjectId === row.subjectId &&
      !!last.head.readAt === !!row.readAt;
    if (sameRun) last.rows.push(row);
    else items.push({ head: row, rows: [row] });
  }
  return items;
}

/** Feed chrome, composed at render — never a second stored string. */
export function groupSummary(item: FeedItem): string {
  const names = Array.from(
    new Set(item.rows.map((r) => r.actorName).filter(Boolean) as string[])
  );
  const subject = item.head.body.replace(/^.*? replied to your question on /, "");
  const who =
    names.length === 1
      ? names[0]!
      : names.length === 2
        ? `${names[0]} and ${names[1]}`
        : `${names[0]}, ${names[1]} and ${names.length - 2} others`;
  return `${who} replied to your question on ${subject}`;
}

export function unreadCount(rows: MockNotification[]): number {
  return rows.filter((r) => !r.readAt).length;
}

export function relativeTime(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.round(days / 7)}w ago`;
}

export function dayBucket(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days < 2) return "Yesterday";
  if (days < 7) return "Earlier this week";
  return "Older";
}
