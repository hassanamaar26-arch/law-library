import { HashRouter, Routes, Route, useLocation } from 'react-router';
import { useEffect } from 'react';
import { Home } from './Home';
import { SubjectPage } from './SubjectPage';
import { LessonReader } from '../features/reader/LessonReader';
import { SearchScreen } from '../features/search/SearchScreen';
import { CourtPage, ToolsPage } from '../features/tools/ToolsPage';
import { ProgressPage } from '../features/progress/ProgressPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { ReviewScreen } from '../features/review/ReviewScreen';
import { ExamRun, ExamSetup } from '../features/exam/ExamScreens';
import { LessonQuiz, MistakesPage, MistakesPractice, SubjectPractice } from '../features/quiz/pages';
import { BottomNav } from '../ui/BottomNav';
import { PrivacyPage } from '../features/settings/PrivacyPage';
import { PrintPartEditor, PrintStudio } from '../features/printStudio/PrintStudio';
import { LessonEssays, MistakeEssays, SubjectEssays } from '../features/essays/pages';
import { LessonWizari, SubjectWizari } from '../features/wizari/pages';
import { SummaryPage } from '../features/summary/SummaryPage';
import { ErrorBoundary, NotFound } from '../ui/ErrorBoundary';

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
      <Screens />
      <BottomNav />
    </HashRouter>
  );
}

function Screens() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/subjects" element={<Home />} />
        <Route path="/s/:id" element={<SubjectPage />} />
        <Route path="/s/:id/l/:n" element={<LessonReader />} />
        <Route path="/s/:id/l/:n/quiz" element={<LessonQuiz />} />
        <Route path="/s/:id/l/:n/essays" element={<LessonEssays />} />
        <Route path="/s/:id/essays" element={<SubjectEssays />} />
        <Route path="/s/:id/l/:n/wizari" element={<LessonWizari />} />
        <Route path="/s/:id/wizari" element={<SubjectWizari />} />
        <Route path="/s/:id/summary" element={<SummaryPage />} />
        <Route path="/s/:id/questions" element={<SubjectPractice />} />
        <Route path="/mistakes" element={<MistakesPage />} />
        <Route path="/mistakes/practice" element={<MistakesPractice />} />
        <Route path="/mistakes/essays" element={<MistakeEssays />} />
        <Route path="/s/:id/tools" element={<ToolsPage />} />
        <Route path="/review" element={<ReviewScreen />} />
        <Route path="/exam" element={<ExamSetup />} />
        <Route path="/exam/run/:sid" element={<ExamRun />} />
        <Route path="/court" element={<CourtPage />} />
        <Route path="/search" element={<SearchScreen />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/print" element={<PrintStudio />} />
        <Route path="/print/new" element={<PrintPartEditor />} />
        <Route path="/print/edit/:key" element={<PrintPartEditor />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </ErrorBoundary>
  );
}
