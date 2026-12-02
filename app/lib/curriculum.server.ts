import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "~/db/schema";
import { eq, inArray } from "drizzle-orm";
import {
  bookmarks,
  comments,
  lessonProgress,
  lessons,
  modules,
  notes,
  quizAnswers,
  quizAttempts,
  quizOptions,
  quizQuestions,
  quizzes,
  videoWatchEvents,
} from "~/db/schema";

// ─── Deleting curriculum ───
// Removing a Quiz, a Lesson or a Module, and everything that hangs off it.
//
// Six tables reference a Lesson and none of them cascades: every foreign key
// in this schema is `no action`, so a Lesson with any child row left behind
// refuses to delete. What dies with a Lesson is therefore written out here
// rather than inferred from the DDL — deleting a Lesson destroys Students'
// Notes, and that is worth being able to read.
//
// Every function takes the database first, so tests can hand in an in-memory
// one. Uses positional parameters (project convention).

export type Db = BetterSQLite3Database<typeof schema>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Queryable = Db | Tx;

/**
 * Deletes a Quiz and everything beneath it.
 *
 * Order matters and runs against the references, not with them: a Quiz
 * Answer points at an Attempt, a Question and an Option, so every Answer
 * goes before any of the three.
 */
function deleteQuizWithin(tx: Queryable, quizId: number) {
  const questionIds = tx
    .select({ id: quizQuestions.id })
    .from(quizQuestions)
    .where(eq(quizQuestions.quizId, quizId))
    .all()
    .map((question) => question.id);

  const attemptIds = tx
    .select({ id: quizAttempts.id })
    .from(quizAttempts)
    .where(eq(quizAttempts.quizId, quizId))
    .all()
    .map((attempt) => attempt.id);

  if (attemptIds.length > 0) {
    tx.delete(quizAnswers)
      .where(inArray(quizAnswers.attemptId, attemptIds))
      .run();
  }
  tx.delete(quizAttempts).where(eq(quizAttempts.quizId, quizId)).run();

  if (questionIds.length > 0) {
    tx.delete(quizOptions)
      .where(inArray(quizOptions.questionId, questionIds))
      .run();
  }
  tx.delete(quizQuestions).where(eq(quizQuestions.quizId, quizId)).run();

  return tx.delete(quizzes).where(eq(quizzes.id, quizId)).returning().get();
}

/** Deletes a Quiz and everything beneath it, in one transaction. */
export function deleteQuiz(db: Db, quizId: number) {
  return db.transaction((tx) => deleteQuizWithin(tx, quizId));
}

/**
 * Deletes a Lesson and everything that hangs off it: its Quiz, the
 * Discussion on it, every Student's progress and watch events, and every
 * Student's Bookmark and Note. A Student's Note is private writing nothing
 * else holds a copy of; deleting the Lesson destroys it.
 */
function deleteLessonWithin(tx: Queryable, lessonId: number) {
  const quizIds = tx
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(eq(quizzes.lessonId, lessonId))
    .all()
    .map((quiz) => quiz.id);

  for (const quizId of quizIds) {
    deleteQuizWithin(tx, quizId);
  }

  tx.delete(comments).where(eq(comments.lessonId, lessonId)).run();
  tx.delete(lessonProgress).where(eq(lessonProgress.lessonId, lessonId)).run();
  tx.delete(videoWatchEvents)
    .where(eq(videoWatchEvents.lessonId, lessonId))
    .run();
  tx.delete(bookmarks).where(eq(bookmarks.lessonId, lessonId)).run();
  tx.delete(notes).where(eq(notes.lessonId, lessonId)).run();

  return tx.delete(lessons).where(eq(lessons.id, lessonId)).returning().get();
}

/** Deletes a Lesson and everything that hangs off it, in one transaction. */
export function deleteLesson(db: Db, lessonId: number) {
  return db.transaction((tx) => deleteLessonWithin(tx, lessonId));
}

/** Deletes a Module, and every Lesson in it, in one transaction. */
export function deleteModule(db: Db, moduleId: number) {
  return db.transaction((tx) => {
    const lessonIds = tx
      .select({ id: lessons.id })
      .from(lessons)
      .where(eq(lessons.moduleId, moduleId))
      .all()
      .map((lesson) => lesson.id);

    for (const lessonId of lessonIds) {
      deleteLessonWithin(tx, lessonId);
    }

    return tx
      .delete(modules)
      .where(eq(modules.id, moduleId))
      .returning()
      .get();
  });
}
