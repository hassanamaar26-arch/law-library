import { HashRouter, Routes, Route } from 'react-router';
import { Home } from './Home';
import { PrintSpike } from '../spike/PrintSpike';

// HashRouter: works on GitHub Pages sub-paths and inside the APK without server rewrites.
export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/spike/print" element={<PrintSpike />} />
      </Routes>
    </HashRouter>
  );
}
