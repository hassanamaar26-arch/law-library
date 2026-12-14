import { Link } from 'react-router';
import { Icon } from '../../ui/Icon';

export const privacyLink = <Link to="/privacy" className="text-indigo-300 underline underline-offset-4">سياسة الخصوصية</Link>;

/** Short privacy notice: the app keeps everything on the device. */
export function PrivacyPage() {
  return (
    <main className="relative min-h-dvh">
      <div className="mx-auto flex max-w-xl flex-col gap-4 px-[18px] pt-14 pb-32 text-[15px] leading-loose text-text-2">
        <div className="flex items-center gap-3">
          <Link to="/settings" aria-label="رجوع" className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-white/5"><Icon name="back" size={20} /></Link>
          <h1 className="font-serif text-[30px] font-bold text-text">سياسة الخصوصية</h1>
        </div>
        <section className="glass flex flex-col gap-2 rounded-[22px] p-4">
          <p>المكتبة القانونية ما تطلب حساباً ولا تجمع أي معلومات عنك.</p>
          <p>تقدّمك (الدروس المقروءة، الإجابات، بنك الأخطاء، المراجعة، الامتحانات والإعدادات) محفوظ على جهازك فقط، وما ينرسل لأي خادم.</p>
          <p>التطبيق ما يستخدم إعلانات ولا أدوات تتبّع أو إحصاء.</p>
          <p>النسخة الاحتياطية ملف تحفظه أنت وتقرر وين ترسله. حذف التطبيق أو بيانات المتصفح يمسح تقدّمك، فاحفظ نسخة قبلها.</p>
          <p>الإنترنت يُستخدم فقط لتنزيل التطبيق ومحتواه وتحديثاته.</p>
        </section>
      </div>
    </main>
  );
}
