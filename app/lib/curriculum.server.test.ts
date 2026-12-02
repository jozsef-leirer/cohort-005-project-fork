import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb, seedBaseData } from "~/test/setup";
import * as schema from "~/db/schema";
import { eq } from "drizzle-orm";
import { deleteLesson, deleteModule, deleteQuiz } from "./curriculum.server";

type TestDb = ReturnType<typeof createTestDb>;

let db: TestDb;
let base: ReturnType<typeof seedBaseData>;
let moduleId: number;

beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);

  moduleId = db
    .insert(schema.modules)
    .values({ courseId: base.course.id, title: "Basics", position: 1 })
    .returning()
    .get().id;
});

function addLesson(title: string, position: number) {
  return db
    .insert(schema.lessons)
    .values({ moduleId, title, position })
    .returning()
    .get();
}

/** A Quiz with a Question, an Option, and a Student's Attempt and Answer. */
function addAttemptedQuiz(lessonId: number) {
  const quiz = db
    .insert(schema.quizzes)
    .values({ lessonId, title: "Quiz", passingScore: 0.8 })
    .returning()
    .get();

  const question = db
    .insert(schema.quizQuestions)
    .values({
      quizId: quiz.id,
      questionText: "Which one?",
      questionType: schema.QuestionType.MultipleChoice,
      position: 1,
    })
    .returning()
    .get();

  const option = db
    .insert(schema.quizOptions)
    .values({ questionId: question.id, optionText: "This one", isCorrect: true })
    .returning()
    .get();

  const attempt = db
    .insert(schema.quizAttempts)
    .values({ userId: base.user.id, quizId: quiz.id, score: 1, passed: true })
    .returning()
    .get();

  db.insert(schema.quizAnswers)
    .values({
      attemptId: attempt.id,
      questionId: question.id,
      selectedOptionId: option.id,
    })
    .run();

  return quiz;
}

/** Everything a Student can leave on a Lesson, so a delete has to clear it. */
function addStudentActivity(lessonId: number) {
  db.insert(schema.comments)
    .values({ lessonId, userId: base.user.id, body: "A question" })
    .run();
  db.insert(schema.lessonProgress)
    .values({
      userId: base.user.id,
      lessonId,
      status: schema.LessonProgressStatus.Completed,
    })
    .run();
  db.insert(schema.videoWatchEvents)
    .values({
      userId: base.user.id,
      lessonId,
      eventType: "play",
      positionSeconds: 30,
    })
    .run();
  db.insert(schema.bookmarks).values({ userId: base.user.id, lessonId }).run();
  db.insert(schema.notes)
    .values({ userId: base.user.id, lessonId, body: "My note" })
    .run();
}

function countRows() {
  return {
    comments: db.select().from(schema.comments).all().length,
    lessonProgress: db.select().from(schema.lessonProgress).all().length,
    videoWatchEvents: db.select().from(schema.videoWatchEvents).all().length,
    bookmarks: db.select().from(schema.bookmarks).all().length,
    notes: db.select().from(schema.notes).all().length,
    quizzes: db.select().from(schema.quizzes).all().length,
    quizQuestions: db.select().from(schema.quizQuestions).all().length,
    quizOptions: db.select().from(schema.quizOptions).all().length,
    quizAttempts: db.select().from(schema.quizAttempts).all().length,
    quizAnswers: db.select().from(schema.quizAnswers).all().length,
    lessons: db.select().from(schema.lessons).all().length,
    modules: db.select().from(schema.modules).all().length,
  };
}

describe("deleting a quiz", () => {
  it("deletes a Quiz a Student has already attempted", () => {
    const lesson = addLesson("Lesson 1", 1);
    const quiz = addAttemptedQuiz(lesson.id);

    expect(deleteQuiz(db, quiz.id)).toMatchObject({ id: quiz.id });
    expect(countRows()).toMatchObject({
      quizzes: 0,
      quizQuestions: 0,
      quizOptions: 0,
      quizAttempts: 0,
      quizAnswers: 0,
    });
  });

  it("leaves the Lesson it hung off alone", () => {
    const lesson = addLesson("Lesson 1", 1);
    const quiz = addAttemptedQuiz(lesson.id);

    deleteQuiz(db, quiz.id);

    expect(countRows()).toMatchObject({ lessons: 1 });
  });
});

describe("deleting a lesson", () => {
  it("deletes a Lesson nothing hangs off", () => {
    const lesson = addLesson("Lesson 1", 1);

    expect(deleteLesson(db, lesson.id)).toMatchObject({ id: lesson.id });
    expect(countRows()).toMatchObject({ lessons: 0 });
  });

  it("deletes a Lesson carrying a Quiz and every kind of Student activity", () => {
    const lesson = addLesson("Lesson 1", 1);
    addAttemptedQuiz(lesson.id);
    addStudentActivity(lesson.id);

    expect(deleteLesson(db, lesson.id)).toMatchObject({ id: lesson.id });
    expect(countRows()).toMatchObject({
      lessons: 0,
      comments: 0,
      lessonProgress: 0,
      videoWatchEvents: 0,
      bookmarks: 0,
      notes: 0,
      quizzes: 0,
      quizQuestions: 0,
      quizOptions: 0,
      quizAttempts: 0,
      quizAnswers: 0,
    });
  });

  it("leaves another Lesson's rows untouched", () => {
    const lesson = addLesson("Lesson 1", 1);
    const other = addLesson("Lesson 2", 2);
    addStudentActivity(lesson.id);
    addStudentActivity(other.id);
    addAttemptedQuiz(other.id);

    deleteLesson(db, lesson.id);

    expect(countRows()).toMatchObject({
      lessons: 1,
      comments: 1,
      lessonProgress: 1,
      videoWatchEvents: 1,
      bookmarks: 1,
      notes: 1,
      quizzes: 1,
      quizAnswers: 1,
    });
    expect(
      db
        .select()
        .from(schema.lessons)
        .where(eq(schema.lessons.id, other.id))
        .get()
    ).toBeDefined();
  });
});

describe("deleting a module", () => {
  it("deletes the Module and every Lesson in it, contents and all", () => {
    const first = addLesson("Lesson 1", 1);
    const second = addLesson("Lesson 2", 2);
    addStudentActivity(first.id);
    addAttemptedQuiz(second.id);
    addStudentActivity(second.id);

    expect(deleteModule(db, moduleId)).toMatchObject({ id: moduleId });
    expect(countRows()).toMatchObject({
      modules: 0,
      lessons: 0,
      comments: 0,
      lessonProgress: 0,
      videoWatchEvents: 0,
      bookmarks: 0,
      notes: 0,
      quizzes: 0,
      quizQuestions: 0,
      quizOptions: 0,
      quizAttempts: 0,
      quizAnswers: 0,
    });
  });

  it("leaves another Module in the same Course alone", () => {
    const lesson = addLesson("Lesson 1", 1);
    addStudentActivity(lesson.id);

    const otherModuleId = db
      .insert(schema.modules)
      .values({ courseId: base.course.id, title: "Advanced", position: 2 })
      .returning()
      .get().id;
    const otherLesson = db
      .insert(schema.lessons)
      .values({ moduleId: otherModuleId, title: "Lesson A", position: 1 })
      .returning()
      .get();
    addStudentActivity(otherLesson.id);

    deleteModule(db, moduleId);

    expect(countRows()).toMatchObject({
      modules: 1,
      lessons: 1,
      notes: 1,
      bookmarks: 1,
    });
  });
});
