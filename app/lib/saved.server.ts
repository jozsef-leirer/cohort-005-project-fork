import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "~/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { bookmarks, courses, lessons, modules, notes } from "~/db/schema";
import { MAX_NOTE_LENGTH } from "~/lib/saved";

// ─── Bookmarks and Notes ───
// A Student's flag on a Lesson, and a Student's own writing about one. Both are
// private to the Student: nothing here ever reads another person's rows. See
// GLOSSARY.md for the language.
//
// Every function takes the database first, so tests can hand in an in-memory
// one. Uses positional parameters (project convention).

export type Db = BetterSQLite3Database<typeof schema>;

type Note = typeof notes.$inferSelect;

export type SavedFailure = { ok: false; error: string };

export type SaveNoteResult = { ok: true; note: Note } | SavedFailure;

/** The Student's Bookmark on a Lesson, or undefined when they have none. */
export function getBookmark(db: Db, userId: number, lessonId: number) {
  return db
    .select()
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.lessonId, lessonId)))
    .get();
}

/**
 * Adds the Student's Bookmark on a Lesson, or removes it when one is already
 * there. Returns whether the Lesson is bookmarked once the toggle has run.
 */
export function toggleBookmark(db: Db, userId: number, lessonId: number) {
  const existing = getBookmark(db, userId, lessonId);

  if (existing) {
    db.delete(bookmarks).where(eq(bookmarks.id, existing.id)).run();
    return false;
  }

  db.insert(bookmarks).values({ userId, lessonId }).run();
  return true;
}

/** The Student's Note on a Lesson, or undefined when they have none. */
export function getNote(db: Db, userId: number, lessonId: number) {
  return db
    .select()
    .from(notes)
    .where(and(eq(notes.userId, userId), eq(notes.lessonId, lessonId)))
    .get();
}

/**
 * Writes the Student's Note on a Lesson. A second save replaces the body and
 * moves `updatedAt` on; `createdAt` stays where it was. The body is trimmed,
 * and a body over the cap is refused rather than truncated.
 */
export function saveNote(
  db: Db,
  userId: number,
  lessonId: number,
  body: string,
  now: Date
): SaveNoteResult {
  const trimmed = body.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Note cannot be empty" };
  }
  if (trimmed.length > MAX_NOTE_LENGTH) {
    return {
      ok: false,
      error: `Note must be ${MAX_NOTE_LENGTH} characters or fewer`,
    };
  }

  const lesson = db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .get();
  if (!lesson) {
    return { ok: false, error: "Lesson not found" };
  }

  const timestamp = now.toISOString();
  const existing = getNote(db, userId, lessonId);

  if (existing) {
    return {
      ok: true,
      note: db
        .update(notes)
        .set({ body: trimmed, updatedAt: timestamp })
        .where(eq(notes.id, existing.id))
        .returning()
        .get(),
    };
  }

  return {
    ok: true,
    note: db
      .insert(notes)
      .values({
        userId,
        lessonId,
        body: trimmed,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .returning()
      .get(),
  };
}

/** Where a saved row points: the Lesson, and the Course it belongs to. */
export type SavedLessonRef = {
  lessonId: number;
  lessonTitle: string;
  moduleTitle: string;
  courseTitle: string;
  courseSlug: string;
};

export type SavedBookmark = SavedLessonRef & {
  id: number;
  createdAt: string;
};

export type SavedNote = SavedLessonRef & {
  id: number;
  body: string;
  updatedAt: string;
};

const lessonRefColumns = {
  lessonId: lessons.id,
  lessonTitle: lessons.title,
  moduleTitle: modules.title,
  courseTitle: courses.title,
  courseSlug: courses.slug,
};

/** The Student's own Bookmarks, newest first, each with the Lesson it flags. */
export function listBookmarks(db: Db, userId: number): SavedBookmark[] {
  return db
    .select({
      id: bookmarks.id,
      createdAt: bookmarks.createdAt,
      ...lessonRefColumns,
    })
    .from(bookmarks)
    .innerJoin(lessons, eq(bookmarks.lessonId, lessons.id))
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .innerJoin(courses, eq(modules.courseId, courses.id))
    .where(eq(bookmarks.userId, userId))
    .orderBy(desc(bookmarks.createdAt))
    .all();
}

/** The Student's own Notes, last edited first, each with the Lesson it is on. */
export function listNotes(db: Db, userId: number): SavedNote[] {
  return db
    .select({
      id: notes.id,
      body: notes.body,
      updatedAt: notes.updatedAt,
      ...lessonRefColumns,
    })
    .from(notes)
    .innerJoin(lessons, eq(notes.lessonId, lessons.id))
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .innerJoin(courses, eq(modules.courseId, courses.id))
    .where(eq(notes.userId, userId))
    .orderBy(desc(notes.updatedAt))
    .all();
}
