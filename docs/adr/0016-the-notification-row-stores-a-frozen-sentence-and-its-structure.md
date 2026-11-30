# The Notification row stores a frozen sentence and the structure it was rendered from

A Notification row carries both the fully rendered sentence it was fired with (`body`, plus a frozen `href` for where it leads) and the structured facts behind it (`type`, `recipientId`, `actorId`, `subjectType`, `subjectId`). The sentence is the record: [ADR 0013](./0013-cadence-owns-the-notification-record-and-feed.md) made Cadence the owner of the record, and `GLOSSARY.md` freezes a Notification's wording at fire time, so rendering from a payload at display time would let a renamed course or a changed catalogue sentence silently rewrite history — and would render nothing at all for a Subject the Recipient can no longer reach, which the Notification Feed is required to keep showing. The structure is the machinery: the collapse key, the Subject's identity, and the per-Type rendering decisions all need facts a string cannot be asked.

## Considered Options

- **The rendered sentence alone** — the notifier writes a string, the feed prints it. Rejected: the Collapsed Group's run key is Recipient + Notification Type + Subject + read state, so the feed would have to recover Type and Subject identity by matching strings, and a per-Type collapsible flag would have nothing to key off.
- **A type tag plus a payload**, rendered at display time. Rejected on immutability, as above, and because it makes every feed page join to the courses, lessons, comments and users the sentence interpolates — for a surface that must render Subjects that have since been archived or soft-deleted.

## Consequences

The redundancy is real and deliberate: a reviewer will read `body` next to `type` and `subjectId` as denormalisation to be cleaned up, and it is not. The price is that a corrected catalogue sentence never reaches rows already fired — which is the frozen-wording rule stated as a cost, not a defect.

`subjectId` is polymorphic and therefore carries no foreign key; nothing in the database prevents it pointing at a row that does not exist, where four nullable typed foreign keys of which exactly one is ever set would have. `recipientId` and `actorId` are real foreign keys to `users`, because Recipients and Actors are always existing Cadence users, but the Subject is allowed to rot: the feed never joins to it.

`href` is frozen at fire time rather than derived at render, because the destination depends on facts only the fire site has cheaply to hand — an approved refund leads to `/settings` or `/team` depending on whether the Purchase was a Team Licence, and the discussion Types anchor to one comment. A route rename therefore ages out of old rows; that is a redirect's job, not a column's.

Rows are immutable except `readAt` (null is Unread), enforced by convention in `app/lib/notifications.server.ts` rather than by a trigger or constraint, consistent with the rest of this schema.
