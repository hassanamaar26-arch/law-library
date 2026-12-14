// Lesson index. Text lives in ./lessons/NN.md (from the summary pages «الملخص المفصل — العقود المسماة»، إعداد: محمد الزمو).

const files = import.meta.glob('./lessons/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const LESSON_SOURCES: Record<number, string> = Object.fromEntries(
  Object.entries(files).map(([path, src]) => [Number(/(\d+)\.md$/.exec(path)![1]), src]),
);

export interface Chapter { n: number; title: string; short: string; lessons: { n: number; title: string }[] }

const L = (from: number, titles: string[]) => titles.map((title, i) => ({ n: from + i, title }));

export const CHAPTERS: Chapter[] = [
  { n: 1, title: 'عقد البيع', short: 'البيع', lessons: L(1, [
    'الأصل والتعريف والخصائص', 'التمييز عن العقود القريبة', 'الأركان والشكلية والتراضي', 'عيوب الرضا وخيار الرؤية',
    'الوعد بالبيع', 'صور الوعد الأخرى وخيار الشرط', 'التجربة والمذاق والعربون', 'المبيع', 'الثمن',
    'نقل ملكية المنقول', 'نقل ملكية العقار', 'التسليم', 'تبعة الهلاك', 'ضمان التعرض', 'ضمان الاستحقاق',
    'العيوب الخفية (1)', 'العيوب الخفية (2)', 'التزامات المشتري', 'بيع الأولياء والوكلاء', 'الحقوق المتنازع فيها',
    'المقايضة وبيع ملك الغير',
  ]) },
  { n: 2, title: 'عقد الإيجار', short: 'الإيجار', lessons: L(22, [
    'التعريف والخصائص', 'التمييز', 'التراضي والأهلية', 'قيود التراضي (م16، م20)', 'الشيء المأجور', 'الأجرة والمدة',
    'التسليم والصيانة والهلاك', 'الضمان والإيداع', 'الأجرة وامتياز المؤجر', 'المحافظة والرد والمصروفات',
    'حق المستأجر والتصرف فيه', 'آثار الباطن والتنازل', 'انتهاء الإيجار', 'انتقال ملكية المأجور',
    'أسباب التخلية (1)', 'أسباب التخلية (2)',
  ]) },
  { n: 3, title: 'عقد المقاولة', short: 'المقاولة', lessons: L(38, [
    'التعريف والخصائص والتكييف', 'التمييز', 'الأركان', 'إنجاز العمل', 'التسليم والهلاك والضمان العادي',
    'الضمان العشري (1)', 'الضمان العشري (2)', 'التمكين والتسلم', 'الأجر', 'تعديل الأجر', 'الباطن والتنازل',
    'إنهاء المقاولة',
  ]) },
];

export const LESSON_COUNT = 49;
export const lessonTitle = (n: number) => CHAPTERS.flatMap((c) => c.lessons).find((l) => l.n === n)?.title ?? '';
export const chapterOf = (n: number) => CHAPTERS.find((c) => c.lessons.some((l) => l.n === n))!;
