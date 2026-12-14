import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { loadCards, subjectById, SUBJECTS, type Card } from '../../data/content';
import { db } from '../../data/db';
import { Icon } from '../../ui/Icon';
import { Masala } from '../reader/Masala';
import type { MasalaData } from '../reader/reader';
import { previews, RATING_AR, type Grade4 } from '../../vendor/uqud/study/srs';
import { buildQueue, rateCard, type QueueItem } from './review';

const KIND_AR: Record<string, string> = { trap: 'فخ امتحاني', mnem: 'للحفظ', why: 'لماذا؟', table: 'جدول', remember: 'تذكّر', important: 'مهم', example: 'مثال', essay: 'سؤال مقالي', masala: 'مسألة', note: 'بطاقة' };
const GRADE_STYLE: Record<Grade4, string> = { 1: '#F87171', 2: '#FCD34D', 3: '#6EE7B7', 4: '#93C5FD' };

async function loadQueue(subject?: string): Promise<QueueItem[]> {
  const read = await db.progress.filter((p) => p.completedAt !== undefined).toArray();
  const due = await db.fsrs.where('due').belowOrEqual(Date.now()).toArray();
  const subjects = new Set([...read.map((p) => p.subject), ...due.map((r) => r.subject)].filter((s) => !subject || s === subject));
  const cards: Record<string, Card[]> = {};
  await Promise.all([...subjects].map(async (s) => (cards[s] = await loadCards(s))));
  return buildQueue(db, cards, new Date(), subject);
}

export function ReviewScreen() {
  const [params] = useSearchParams();
  const subject = params.get('s') ?? undefined;
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const busy = useRef(false);
  useEffect(() => {
    setQueue(null);
    setI(0);
    setShown(false);
    void loadQueue(subject).then(setQueue);
  }, [subject]);

  const item = queue?.[i];
  const s = item ? subjectById(item.card.id.split(':')[0]!) : subject ? subjectById(subject) : undefined;

  async function rate(g: Grade4) {
    if (!item || busy.current) return;
    busy.current = true;
    try {
      const next = await rateCard(db, item.card, g);
      setDone((n) => n + 1);
      setShown(false);
      // «نسيت» brings the card back at the end of this session
      if (g === 1) setQueue((q) => (q ? [...q, { ...item, isNew: false, state: next }] : q)); // shown again with its new state
      setI((k) => k + 1);
    } finally {
      busy.current = false;
    }
  }

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-16 h-72 w-72 rounded-full" style={{ background: 'radial-gradient(circle, rgba(245,158,11,0.22), transparent 70%)' }} />
      <div className="relative mx-auto flex max-w-2xl flex-col gap-4 px-[18px] pt-[max(52px,env(safe-area-inset-top))] pb-40">
        <div className="flex items-center gap-2.5">
          <Link to={subject ? `/s/${subject}` : '/'} aria-label="رجوع" className="flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/10 bg-white/5">
            <Icon name="back" size={20} color="#E2E8F0" width={2} />
          </Link>
          <div className="flex flex-1 flex-col">
            <h1 className="text-lg font-bold">المراجعة الذكية</h1>
            <span className="text-xs text-muted">{subject ? subjectById(subject)?.name : 'كل المواد'}{queue ? ` · ${Math.max(0, queue.length - i)} بطاقة متبقية` : ''}</span>
          </div>
        </div>

        {!subject && (
          <div className="no-scrollbar -mx-[18px] flex gap-2 overflow-x-auto px-[18px]">
            <Link to="/review" className="h-9 shrink-0 rounded-xl border border-indigo bg-indigo px-3 pt-1.5 text-[13px] font-semibold">الكل</Link>
            {SUBJECTS.map((x) => <Link key={x.id} to={`/review?s=${x.id}`} className="h-9 shrink-0 rounded-xl border border-white/10 bg-white/5 px-3 pt-1.5 text-[13px] text-text-2">{x.short}</Link>)}
          </div>
        )}

        {!queue ? (
          <div className="h-64 animate-pulse rounded-3xl bg-white/5" />
        ) : !item ? (
          <div className="glass flex flex-col items-center gap-2 rounded-3xl p-6 text-center">
            <span className="text-3xl">{done ? '✓' : ''}</span>
            <p className="text-base font-bold">{done ? `خلصت مراجعة اليوم: ${done} بطاقة` : 'ماكو بطاقات للمراجعة الآن'}</p>
            <p className="text-sm leading-relaxed text-text-2">{done ? 'البطاقات ترجع بالوقت المناسب حتى تثبت بالذاكرة.' : 'اقرأ درساً لآخره حتى تظهر بطاقاته هنا (20 بطاقة جديدة باليوم كحد أقصى).'}</p>
          </div>
        ) : (
          <>
            <article className="flex min-h-[300px] flex-col gap-3 rounded-[26px] border border-white/10 bg-white/[0.05] p-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold" style={{ color: s?.accent }}>{s?.short} · الدرس {item.card.lesson}</span>
                <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-text-2">{item.isNew ? 'جديدة · ' : ''}{KIND_AR[item.card.kind] ?? 'بطاقة'}</span>
              </div>
              <p className="font-serif text-[22px] font-bold leading-[1.75]">{item.card.front}</p>
              {shown && (
                <div className="border-t border-white/10 pt-3">
                  {item.card.masala ? (
                    <Masala title={item.card.masala.title} data={item.card.masala as unknown as MasalaData} />
                  ) : (
                    <p className="font-serif text-[19px] leading-[1.9] whitespace-pre-line text-[#E2E8F0]">{item.card.back}</p>
                  )}
                </div>
              )}
            </article>
            <div className="fixed inset-x-0 bottom-0 z-10 px-4 pb-[max(20px,env(safe-area-inset-bottom))]">
              <div className="mx-auto max-w-2xl">
                {!shown ? (
                  <button className="btn-primary h-14 w-full rounded-[18px]" onClick={() => setShown(true)}>أظهر الجواب</button>
                ) : (
                  <div className="grid grid-cols-4 gap-2" role="group" aria-label="قيّم تذكّرك">
                    {([1, 2, 3, 4] as Grade4[]).map((g) => {
                      const p = previews(item.state, new Date());
                      return (
                        <button key={g} onClick={() => rate(g)} className="flex h-16 flex-col items-center justify-center rounded-2xl border bg-[rgba(22,31,51,0.96)]" style={{ borderColor: `${GRADE_STYLE[g]}66` }}>
                          <span className="text-sm font-bold" style={{ color: GRADE_STYLE[g] }}>{RATING_AR[g]}</span>
                          <span className="text-[11px] text-muted">{p[g]}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
