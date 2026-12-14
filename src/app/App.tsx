import { HashRouter, Routes, Route, useLocation } from 'react-router';
import { useEffect } from 'react';
import { Home } from './Home';
import { SubjectPage } from './SubjectPage';
import { LessonReader } from '../features/reader/LessonReader';
import { SearchScreen } from '../features/search/SearchScreen';
import { ReviewScreen } from '../features/review/ReviewScreen';
import { ExamRun, ExamSetup } from '../features/exam/ExamScreens';
import { LessonQuiz, MistakesPage, MistakesPractice, SubjectPractice } from '../features/quiz/pages';
import { BottomNav } from '../ui/BottomNav';
import { Stub } from '../ui/Stub';
import { PrintSpike } from '../spike/PrintSpike';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// HashRouter: works on GitHub Pages sub-paths and inside the APK without server rewrites.
export function App() {
  return (
    <HashRouter>
      <ScrollTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/subjects" element={<Home />} />
        <Route path="/s/:id" element={<SubjectPage />} />
        <Route path="/s/:id/l/:n" element={<LessonReader />} />
        <Route path="/s/:id/l/:n/quiz" element={<LessonQuiz />} />
        <Route path="/s/:id/questions" element={<SubjectPractice />} />
        <Route path="/mistakes" element={<MistakesPage />} />
        <Route path="/mistakes/practice" element={<MistakesPractice />} />
        <Route path="/s/:id/tools" element={<Stub title="أدوات المادة" milestone="M7" />} />
        <Route path="/review" element={<ReviewScreen />} />
        <Route path="/exam" element={<ExamSetup />} />
        <Route path="/exam/run/:sid" element={<ExamRun />} />
        <Route path="/court" element={<Stub title="المحكمة الافتراضية" milestone="M7" />} />
        <Route path="/search" element={<SearchScreen />} />
        <Route path="/progress" element={<Stub title="تقدّمي" milestone="M8" />} />
        <Route path="/settings" element={<Stub title="الإعدادات" milestone="M8" />} />
        <Route path="/spike/print" element={<PrintSpike />} />
      </Routes>
      <BottomNav />
    </HashRouter>
  );
}
