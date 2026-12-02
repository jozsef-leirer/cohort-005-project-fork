import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb, seedBaseData } from "~/test/setup";
import * as schema from "~/db/schema";
import { eq } from "drizzle-orm";
import {
  getBookmark,
  getNote,
  listBookmarks,
  listNotes,
  saveNote,
  toggleBookmark,
} from "./saved.server";
import { MAX_NOTE_LENGTH } from "./saved";

type TestDb = ReturnType<typeof createTestDb>;

const NOW = new Date(2026, 9, 6, 12, 0, 0);
const LATER = new Date(2026, 9, 7, 9, 30, 0);

let db: TestDb;
let base: ReturnType<typeof seedBaseData>;
let lessonId: number;
let otherLessonId: number;
let otherStudentId: number;

beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);

  const module = db
    .insert(schema.modules)
    .values({ courseId: base.course.id, title: "Basics", position: 1 })
    .returning()
    .get();

  lessonId = db
    .insert(schema.lessons)
    .values({ moduleId: module.id, title: "Lesson 1", position: 1 })
    .returning()
    .get().id;

  otherLessonId = db
    .insert(schema.lessons)
    .values({ moduleId: module.id, title: "Lesson 2", position: 2 })
    .returning()
    .get().id;

  otherStudentId = db
    .insert(schema.users)
    .values({
      name: "Other Student",
      email: "other@example.com",
      role: schema.UserRole.Student,
    })
    .returning()
    .get().id;
});

describe("toggling a bookmark", () => {
  it("creates a Bookmark on a Lesson that has none", () => {
    expect(toggleBookmark(db, base.user.id, lessonId)).toBe(true);
    expect(getBookmark(db, base.user.id, lessonId)).toBeDefined();
  });

  it("removes the Bookmark when toggled again", () => {
    toggleBookmark(db, base.user.id, lessonId);

    expect(toggleBookmark(db, base.user.id, lessonId)).toBe(false);
    expect(getBookmark(db, base.user.id, lessonId)).toBeUndefined();
  });

  it("never leaves a Student with two Bookmarks on one Lesson", () => {
    toggleBookmark(db, base.user.id, lessonId);
    toggleBookmark(db, base.user.id, lessonId);
    toggleBookmark(db, base.user.id, lessonId);

    expect(listBookmarks(db, base.user.id)).toHaveLength(1);
  });

  it("refuses a second Bookmark row on the same pair", () => {
    toggleBookmark(db, base.user.id, lessonId);

    expect(() =>
      db
        .insert(schema.bookmarks)
        .values({ userId: base.user.id, lessonId })
        .run()
    ).toThrow();
  });
});

describe("saving a note", () => {
  it("creates a Note on a Lesson that has none, trimmed", () => {
    const result = saveNote(db, base.user.id, lessonId, "  My note  ", NOW);

    expect(result).toEqual({
      ok: true,
      note: expect.objectContaining({ body: "My note" }),
    });
  });

  it("replaces the body and moves the last edited time on", () => {
    saveNote(db, base.user.id, lessonId, "First pass", NOW);
    const second = saveNote(db, base.user.id, lessonId, "Second pass", LATER);

    if (!second.ok) throw new Error(second.error);
    expect(second.note.body).toBe("Second pass");
    expect(second.note.updatedAt).toBe(LATER.toISOString());
    expect(second.note.createdAt).toBe(NOW.toISOString());
  });

  it("never leaves a Student with two Notes on one Lesson", () => {
    saveNote(db, base.user.id, lessonId, "First", NOW);
    saveNote(db, base.user.id, lessonId, "Second", LATER);

    expect(listNotes(db, base.user.id)).toHaveLength(1);
  });

  it("accepts a Note at exactly the cap", () => {
    const body = "a".repeat(MAX_NOTE_LENGTH);

    expect(saveNote(db, base.user.id, lessonId, body, NOW).ok).toBe(true);
  });

  it("refuses a Note over the cap rather than truncating it", () => {
    const body = "a".repeat(MAX_NOTE_LENGTH + 1);

    expect(saveNote(db, base.user.id, lessonId, body, NOW)).toEqual({
      ok: false,
      error: `Note must be ${MAX_NOTE_LENGTH} characters or fewer`,
    });
    expect(getNote(db, base.user.id, lessonId)).toBeUndefined();
  });

  it("refuses an empty Note", () => {
    expect(saveNote(db, base.user.id, lessonId, "   ", NOW).ok).toBe(false);
  });

  it("keeps the body as plain text, markdown characters and all", () => {
    const result = saveNote(db, base.user.id, lessonId, "# not a heading\n*x*", NOW);

    if (!result.ok) throw new Error(result.error);
    expect(result.note.body).toBe("# not a heading\n*x*");
  });
});

describe("the saved lists", () => {
  it("lists a Student's Bookmarks newest first, with Lesson and Course", () => {
    db.insert(schema.bookmarks)
      .values({
        userId: base.user.id,
        lessonId,
        createdAt: NOW.toISOString(),
      })
      .run();
    db.insert(schema.bookmarks)
      .values({
        userId: base.user.id,
        lessonId: otherLessonId,
        createdAt: LATER.toISOString(),
      })
      .run();

    expect(listBookmarks(db, base.user.id)).toEqual([
      expect.objectContaining({
        lessonId: otherLessonId,
        lessonTitle: "Lesson 2",
        courseTitle: base.course.title,
        courseSlug: base.course.slug,
      }),
      expect.objectContaining({ lessonId, lessonTitle: "Lesson 1" }),
    ]);
  });

  it("lists a Student's Notes last edited first, with Lesson and Course", () => {
    saveNote(db, base.user.id, lessonId, "Older", NOW);
    saveNote(db, base.user.id, otherLessonId, "Newer", LATER);

    expect(listNotes(db, base.user.id)).toEqual([
      expect.objectContaining({ body: "Newer", lessonTitle: "Lesson 2" }),
      expect.objectContaining({
        body: "Older",
        lessonTitle: "Lesson 1",
        courseTitle: base.course.title,
      }),
    ]);
  });

  it("shows only the Student's own rows, never another Student's", () => {
    toggleBookmark(db, otherStudentId, lessonId);
    saveNote(db, otherStudentId, lessonId, "Not yours", NOW);

    expect(listBookmarks(db, base.user.id)).toEqual([]);
    expect(listNotes(db, base.user.id)).toEqual([]);
  });
});

// Approving a Refund deletes the Student's Enrollment row (see
// `approveRefundRequest`). Their Bookmarks and Notes are expected to outlive
// it: the Lesson pages become unreachable, the rows are not erased.
describe("after a refund", () => {
  it("keeps the Student's Bookmarks and Notes when their Enrollment goes", () => {
    const enrollment = db
      .insert(schema.enrollments)
      .values({ userId: base.user.id, courseId: base.course.id })
      .returning()
      .get();

    toggleBookmark(db, base.user.id, lessonId);
    saveNote(db, base.user.id, lessonId, "Still mine", NOW);

    db.delete(schema.enrollments)
      .where(eq(schema.enrollments.id, enrollment.id))
      .run();

    expect(listBookmarks(db, base.user.id)).toHaveLength(1);
    expect(listNotes(db, base.user.id)).toHaveLength(1);
  });
});
