// Lesson index. Text lives in ./lessons/NN.md (from the booklet «الميراث — شرح مبسط في عشرين درساً»، إعداد: محمد الزمو).

const files = import.meta.glob('./lessons/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const LESSON_SOURCES: Record<number, string> = Object.fromEntries(
  Object.entries(files).map(([path, src]) => [Number(/(\d+)\.md$/.exec(path)![1]), src]),
);

export interface Chapter { n: number; title: string; lessons: { n: number; title: string }[] }

export const CHAPTERS: Chapter[] = [
  { n: 1, title: 'المدخل العام', lessons: [
    { n: 1, title: 'أساس الميراث' },
    { n: 2, title: 'الورثة في الفقهين، والحجب' },
    { n: 3, title: 'موانع الميراث' },
  ] },
  { n: 2, title: 'حساب المسألة الإرثية', lessons: [
    { n: 4, title: 'كيفية حل المسألة الإرثية' },
  ] },
  { n: 3, title: 'أصحاب الفروض (1)', lessons: [
    { n: 5, title: 'ميراث الزوجين' },
    { n: 6, title: 'ميراث البنت' },
    { n: 7, title: 'ميراث بنت الابن' },
    { n: 8, title: 'الوصية الواجبة، والانكسار والتصحيح' },
  ] },
  { n: 4, title: 'أصحاب الفروض (2)', lessons: [
    { n: 9, title: 'ميراث الأب' },
    { n: 10, title: 'ميراث الأم، والعمريتان' },
    { n: 11, title: 'ميراث الجد' },
    { n: 12, title: 'ميراث الجدة' },
    { n: 13, title: 'الأخت الشقيقة، والمشتركة' },
    { n: 14, title: 'ميراث الأخت لأب' },
    { n: 15, title: 'الإخوة والأخوات لأم' },
  ] },
  { n: 5, title: 'أنواع المسائل والتطبيق', lessons: [
    { n: 16, title: 'العادلة والعائلة (العول)' },
    { n: 17, title: 'الرد' },
    { n: 18, title: 'تقسيم مبلغ التركة' },
    { n: 19, title: 'تمارين محلولة (1–4)' },
    { n: 20, title: 'تمارين بالمبالغ (5–8)' },
  ] },
];
