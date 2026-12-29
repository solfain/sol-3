import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { Spinner } from './components/ui/Spinner';

const HomePage = lazy(() => import('./pages/HomePage').then((module) => ({ default: module.HomePage })));
const ExplorePage = lazy(() => import('./pages/ExplorePage').then((module) => ({ default: module.ExplorePage })));
const TrendingPage = lazy(() => import('./pages/TrendingPage').then((module) => ({ default: module.TrendingPage })));
const LatestPage = lazy(() => import('./pages/LatestPage').then((module) => ({ default: module.LatestPage })));
const SearchPage = lazy(() => import('./pages/SearchPage').then((module) => ({ default: module.SearchPage })));
const GenresPage = lazy(() => import('./pages/GenresPage').then((module) => ({ default: module.GenresPage })));
const GenrePage = lazy(() => import('./pages/GenrePage').then((module) => ({ default: module.GenrePage })));
const AnimePage = lazy(() => import('./pages/AnimePage').then((module) => ({ default: module.AnimePage })));
const WatchPage = lazy(() => import('./pages/WatchPage').then((module) => ({ default: module.WatchPage })));
const LibraryPage = lazy(() => import('./pages/LibraryPage').then((module) => ({ default: module.LibraryPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((module) => ({ default: module.AboutPage })));
const ContactPage = lazy(() => import('./pages/ContactPage').then((module) => ({ default: module.ContactPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((module) => ({ default: module.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/TermsPage').then((module) => ({ default: module.TermsPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })));

function RouteFallback() {
  return (
    <div className="route-fallback">
      <Spinner size={22} label="Loading page" />
    </div>
  );
}

export function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="trending" element={<TrendingPage />} />
          <Route path="latest" element={<LatestPage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="genres" element={<GenresPage />} />
          <Route path="genres/:genre" element={<GenrePage />} />
          <Route path="anime/:id" element={<AnimePage />} />
          <Route path="watch/:id" element={<WatchPage />} />
          <Route path="watch/:id/:episode" element={<WatchPage />} />
          <Route path="library" element={<LibraryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="terms" element={<TermsPage />} />
          <Route path="home" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
