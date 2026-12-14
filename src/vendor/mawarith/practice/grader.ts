// Expected answers for each solving step, and grading. Pure functions.
import type { HeirKey, HeirResult, ResultKey, School, Solution } from '../engine/heirs';
import { distribute } from '../engine/money';

export const SHARE_OPTIONS = ['1/2', '1/4', '1/8', '2/3', '1/3', '1/6', 'الباقي', '1/6 + الباقي', 'ثلث الباقي', 'مقاسمة'] as const;
export type ShareOption = (typeof SHARE_OPTIONS)[number];
export const KIND_OPTIONS = { adila: 'عادلة', awl: 'عائلة (عول)', radd: 'ردّية (رد)' } as const;

export function shareLabel(h: HeirResult): ShareOption | 'محجوب' | undefined {
  if (h.status === 'blocked' || h.status === 'excluded') return 'محجوب';
  if (/قاسم|المقاسمة|سقط/.test(h.basis)) return 'مقاسمة';
  if (h.status === 'fard+asaba') return h.fard?.toString() === '1/6' ? '1/6 + الباقي' : undefined;
  if (h.status === 'fard') {
    if (/العمرية/.test(h.basis)) return 'ثلث الباقي';
    const f = (h.classFard ?? h.fard)?.toString();
    return (SHARE_OPTIONS as readonly string[]).includes(f ?? '') ? (f as ShareOption) : undefined;
  }
  return 'الباقي';
}

export interface Expected {
  heirs: HeirResult[];
  status: Partial<Record<ResultKey, boolean>>; // true = يرث
  share: Partial<Record<ResultKey, ShareOption>>;
  baseAsl: number;
  kind: keyof typeof KIND_OPTIONS;
  aslAfter: number;
  finalAsl: number;
  sihaam: Partial<Record<ResultKey, number>>;
  amounts?: Partial<Record<ResultKey, number>>;
}

/** Returns undefined when the solution uses a share the step-picker can't express (case is skipped). */
export function expected(sol: Solution, estate?: number): Expected | undefined {
  const heirs = sol.heirs.filter((h) => h.count > 0);
  const status: Expected['status'] = {};
  const share: Expected['share'] = {};
  const sihaam: Expected['sihaam'] = {};
  for (const h of heirs) {
    const inherits = h.status !== 'blocked' && h.status !== 'excluded';
    status[h.key] = inherits;
    if (!inherits) continue;
    const l = shareLabel(h);
    if (!l || l === 'محجوب') return undefined;
    share[h.key] = l;
    sihaam[h.key] = Number(h.sihaam);
  }
  let amounts: Expected['amounts'];
  if (estate) {
    const d = distribute(sol, BigInt(estate));
    amounts = Object.fromEntries(heirs.filter((h) => status[h.key]).map((h) => [h.key, Number(d.groups.get(h.key) ?? 0n)]));
  }
  return { heirs, status, share, baseAsl: Number(sol.baseAsl), kind: sol.kind, aslAfter: Number(sol.aslAfter), finalAsl: Number(sol.finalAsl), sihaam, amounts };
}

export type StepId = 'status' | 'share' | 'asl' | 'kind' | 'final' | 'sihaam' | 'money';
export const STEP_TITLE: Record<StepId, string> = {
  status: '1. مَن يرث ومَن يُحجب؟',
  share: '2. نصيب كل وارث',
  asl: '3. أصل المسألة',
  kind: '4. نوع المسألة',
  final: '5. التصحيح',
  sihaam: '6. سهام كل وارث',
  money: '7. المبلغ لكل وارث',
};
export const STEP_CONCEPT: Record<StepId, string> = { status: 'hajb', share: 'fard', asl: 'asl', kind: 'awl-radd', final: 'tashih', sihaam: 'sihaam', money: 'money' };

export interface StepResult { ok: boolean; wrong: ResultKey[]; concepts: string[] }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && /^\s*\d+\s*$/.test(v) ? Number(v) : NaN);

export function grade(step: StepId, e: Expected, answer: Record<string, unknown>): StepResult {
  const wrong: ResultKey[] = [];
  const concepts: string[] = [];
  const perHeir = (keys: ResultKey[], ok: (k: ResultKey) => boolean, concept: string) => {
    for (const k of keys) if (!ok(k)) { wrong.push(k); concepts.push(`${concept}:${k}`); }
  };
  const inh = e.heirs.filter((h) => e.status[h.key]).map((h) => h.key);
  switch (step) {
    case 'status':
      perHeir(e.heirs.map((h) => h.key), (k) => answer[k] === e.status[k], 'hajb');
      break;
    case 'share':
      perHeir(inh, (k) => answer[k] === e.share[k], 'fard');
      break;
    case 'asl':
      if (num(answer.value) !== e.baseAsl) concepts.push('asl');
      break;
    case 'kind':
      if (answer.kind !== e.kind || (e.kind !== 'adila' && num(answer.after) !== e.aslAfter)) concepts.push(e.kind === 'adila' ? 'kind' : e.kind);
      break;
    case 'final':
      if (num(answer.value) !== e.finalAsl) concepts.push('tashih');
      break;
    case 'sihaam':
      perHeir(inh, (k) => num(answer[k]) === e.sihaam[k], 'sihaam');
      break;
    case 'money': {
      const counts = new Map(e.heirs.map((h) => [h.key, h.count]));
      perHeir(inh, (k) => Math.abs(num(answer[k]) - (e.amounts?.[k] ?? NaN)) <= (counts.get(k) ?? 1), 'money');
      break;
    }
  }
  return { ok: wrong.length === 0 && concepts.length === 0, wrong, concepts };
}

export function stepsFor(e: Expected): StepId[] {
  return ['status', 'share', 'asl', 'kind', 'final', 'sihaam', ...(e.amounts ? (['money'] as StepId[]) : [])];
}

export const SCHOOL_AR: Record<School, string> = { sunni: 'الفقه السني', jafari: 'الفقه الجعفري', iraqi: 'القانون العراقي' };
export type { HeirKey };
