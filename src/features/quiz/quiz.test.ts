import 'fake-indexeddb/auto';
import fc from 'fast-check';
import { LawDB } from '../../data/db';
import { answerQuestion, finishLessonQuiz, makeSession, pickQuestions, prepare, mistakesToPractice, PASS } from './quiz';
import type { Question } from '../../data/content';

const q = (i: number, lesson = 1, answer = 0): Question => ({ id: `ithbat:${lesson}-${i}`, lesson, prompt: `س${i}`, options: ['أ', 'ب', 'ج', 'د', 'هـ'], answer, explain: 'لأن' });
const all = Array.from({ length: 30 }, (_, i) => q(i, 1 + (i % 3)));

describe('picking and preparing questions', () => {
  it('picks n distinct questions, the same for the same seed', () => {
    const a = pickQuestions(all, 10, 42);
    expect(a).toHaveLength(10);
    expect(new Set(a.map((x) => x.id)).size).toBe(10);
    expect(pickQuestions(all, 10, 42)).toEqual(a);
    expect(pickQuestions(all, 50, 1)).toHaveLength(30);
    expect(pickQuestions([], 10, 1)).toEqual([]);
  });

  it('shuffling options always keeps the right answer right', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 4 }), fc.integer(), (answer, seed) => {
        const p = prepare(q(1, 1, answer), seed);
        expect(p.options[p.answer]).toBe(q(1, 1, answer).options[answer]);
        expect([...p.options].sort()).toEqual([...q(1).options].sort());
      }),
    );
  });
});

describe('answering', () => {
  let db: LawDB;
  beforeEach(async () => {
    db = new LawDB(`q-${Math.random()}`);
    await db.open();
  });

  it('a double tap records one attempt only', async () => {
    const s = makeSession();
    const first = await answerQuestion(db, { sessionId: s, question: q(1), chosen: 2, correct: false, mode: 'lesson' });
    const second = await answerQuestion(db, { sessionId: s, question: q(1), chosen: 0, correct: true, mode: 'lesson' });
    expect(first.recorded).toBe(true);
    expect(second.recorded).toBe(false);
    expect(await db.attempts.count()).toBe(1);
    expect((await db.mistakes.get(q(1).id))?.timesWrong).toBe(1);
  });

  it('a wrong answer goes to the mistakes bank; two right retries clear it', async () => {
    await answerQuestion(db, { sessionId: makeSession(), question: q(5), chosen: 1, correct: false, mode: 'lesson' });
    await answerQuestion(db, { sessionId: makeSession(), question: q(5), chosen: 3, correct: false, mode: 'exam' });
    let m = await db.mistakes.get(q(5).id);
    expect(m).toMatchObject({ timesWrong: 2, rightStreak: 0, cleared: 0, subject: 'ithbat' });
    await answerQuestion(db, { sessionId: makeSession(), question: q(5), chosen: 0, correct: true, mode: 'mistakes' });
    expect((await db.mistakes.get(q(5).id))?.cleared).toBe(0);
    await answerQuestion(db, { sessionId: makeSession(), question: q(5), chosen: 0, correct: true, mode: 'mistakes' });
    m = await db.mistakes.get(q(5).id);
    expect(m?.cleared).toBe(1);
    expect(await mistakesToPractice(db)).toEqual([]);
  });

  it('a wrong answer after being cleared brings it back', async () => {
    await db.mistakes.put({ questionId: q(7).id, subject: 'ithbat', lastWrongAt: 1, timesWrong: 1, rightStreak: 2, cleared: 1 });
    await answerQuestion(db, { sessionId: makeSession(), question: q(7), chosen: 4, correct: false, mode: 'lesson' });
    expect(await db.mistakes.get(q(7).id)).toMatchObject({ cleared: 0, rightStreak: 0, timesWrong: 2 });
  });

  it('right answers outside the bank do not create mistakes', async () => {
    await answerQuestion(db, { sessionId: makeSession(), question: q(8), chosen: 0, correct: true, mode: 'lesson' });
    expect(await db.mistakes.count()).toBe(0);
  });

  it('keeps the best lesson quiz score and only raises it', async () => {
    await finishLessonQuiz(db, 'ithbat:3', 60);
    await finishLessonQuiz(db, 'ithbat:3', 90);
    await finishLessonQuiz(db, 'ithbat:3', 40);
    expect((await db.progress.get('ithbat:3'))?.quizBest).toBe(90);
    expect(PASS).toBe(80);
  });

  it('rejects impossible scores', async () => {
    await expect(finishLessonQuiz(db, 'ithbat:3', 101)).rejects.toThrow();
  });
  it('ministerial questions: options shuffle but «جميع ما ذكر» / «غير ما تم ذكره» stay last, answer follows its text', () => {
    const w: Question = { id: 'uqud:1:w1', lesson: 1, prompt: 'من خصائص البيع :', options: ['رضائي', 'ملزم', 'معاوضة', 'جميع ما ذكر', 'غير ما تم ذكره'], answer: 3, explain: '', wizari: true };
    for (let seed = 0; seed < 50; seed++) {
      const p = prepare(w, seed);
      expect(p.options.slice(3)).toEqual(['جميع ما ذكر', 'غير ما تم ذكره']);
      expect(p.options[p.answer]).toBe('جميع ما ذكر');
      expect(p.order.map((i) => w.options[i])).toEqual(p.options);
    }
  });
});
