// Question bank of the booklet «بنك أسئلة العقود المسماة» (OCR'd by tools/ocr2bank.py, mapped to the app's 49 lessons).
import raw from './bank.json';

export interface BankItem {
  id: string;
  /** App lesson 1–49. */
  lesson: number;
  /** Lesson number in the question booklet (1–55). */
  old: number;
  type: 'mcq' | 'why';
  prompt: string;
  options?: string[];
  correct?: number;
  explain: string;
}

interface RawItem { id: number; lesson: number; old: number; type: string; prompt: string; options?: string[]; correct?: number; explain: string; ctx?: string }

// Hand-written additions where the booklet has fewer than 6 MCQs for a lesson (content from the lesson page).
const EXTRA: RawItem[] = [
  { id: 9001, lesson: 25, old: 28, type: 'mcq', prompt: 'مدرّس في الموصل نُقل إلى أربيل فأخلى داره المستأجرة، وجاء بدله مدرّس منقول إلى الموصل في الوظيفة نفسها. ما حقه؟', options: ['لا حق له إلا برضا المالك', 'يشغل الدار بشروط العقد السابق نفسها رغم إرادة المالك (م16)', 'يشغلها بأجرة يحددها المالك من جديد', 'يشغلها مؤقتاً لسنة واحدة'], correct: 1, explain: 'م16: للمنقول أن يشغل المسكن الذي كان يشغله سلفه بشروط العقد السابق نفسها، والأجرة من تاريخ الإخلاء الفعلي.' },
  { id: 9002, lesson: 25, old: 28, type: 'mcq', prompt: 'موظف نُقل ليحل محل سلفه، وكان السلف يستأجر مخزناً لا مسكناً. هل يستفيد من م16؟', options: ['نعم، لأن النص عام', 'لا، لأن م16 خاصة بالمسكن لا المتجر أو المخزن', 'نعم إذا وافقت الدائرة', 'لا، إلا بعد 90 يوماً'], correct: 1, explain: 'من شروط م16 أن يكون المأجور مسكناً — لا متجراً ولا معرضاً ولا مخزناً.' },
  { id: 9003, lesson: 25, old: 28, type: 'mcq', prompt: 'خلا مسكن معدّ للإيجار. خلال كم يوماً يجب على المالك إخبار ضريبة العقار بخلوّه (م20)؟', options: ['6 أيام', '15 يوماً', '30 يوماً', '90 يوماً'], correct: 1, explain: 'الإخبار خلال 15 يوماً من الخلو، ولا يبقى خالياً أكثر من 90 يوماً بلا عذر، وتسليم المفاتيح بعد التبليغ خلال 6 أيام.' },
  { id: 9004, lesson: 25, old: 28, type: 'mcq', prompt: 'أي العقارات الآتية لا تشمله م20 (التأجير الجبري للعقار الخالي)؟', options: ['شقة سكنية معدّة للإيجار', 'دار سكنية جديدة أكمل بناؤها', 'كراج أو مطعم', 'مسكن خلا منذ أربعة أشهر'], correct: 2, explain: 'م20 خاصة بالمسكن المعدّ للإيجار، فلا تشمل الحوانيت والمطاعم والكراجات.' },
];

export const BANK: BankItem[] = [...(raw as RawItem[]), ...EXTRA].map((q) => ({
  id: `b${q.id}`,
  lesson: q.lesson,
  old: q.old,
  type: q.type === 'why' ? 'why' : 'mcq',
  // follow-up questions ("في المسألة نفسها (س3)") carry the scenario they refer to
  prompt: q.ctx ? `${q.ctx} — ${q.prompt}` : q.prompt,
  options: q.options,
  correct: q.correct,
  explain: q.explain,
}));
