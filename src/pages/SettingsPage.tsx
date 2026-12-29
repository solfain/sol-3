import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { ClearAction } from '../components/ui/ClearAction';
import { Segmented, Select, Toggle } from '../components/ui/Controls';
import { Icon } from '../components/ui/Icon';
import { clearApiCache } from '../api/client';
import { library, libraryStats, useLibrary } from '../lib/library';
import {
  ACCENT_OPTIONS,
  THEME_OPTIONS,
  preferences,
  usePreferences,
  type AudioPref,
  type TitleLanguagePref,
} from '../lib/preferences';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function SettingsPage() {
  useDocumentTitle('Settings');
  const prefs = usePreferences();
  const state = useLibrary();
  const stats = libraryStats(state);
  const [exported, setExported] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);

  const exportLibrary = () => {
    const payload = {
      app: 'ASH',
      exportedAt: new Date().toISOString(),
      preferences: prefs,
      library: state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ash-library-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 3200);
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Tune how ASH looks and plays. Everything is stored on this device only — clearing it takes one tap."
        aside={
          <Link to="/library" className="btn btn--ghost btn--sm">
            <Icon name="layers" size={15} /> My library
          </Link>
        }
      />

      <div className="shell settings">
        <section className="settings__group">
          <div className="settings__group-head">
            <span className="eyebrow">Appearance</span>
            <h2>Theme</h2>
            <p>The interface stays dark by design. Pick the tone that suits your display.</p>
          </div>

          <div className="theme-grid">
            {THEME_OPTIONS.map((theme) => (
              <button
                key={theme.value}
                className={`theme-card${prefs.theme === theme.value ? ' is-active' : ''}`}
                onClick={() => preferences.update('theme', theme.value)}
                aria-pressed={prefs.theme === theme.value}
              >
                <span className={`theme-card__preview theme-card__preview--${theme.value}`}>
                  <span className="theme-card__bar" />
                  <span className="theme-card__block" />
                  <span className="theme-card__block theme-card__block--wide" />
                </span>
                <span className="theme-card__label">
                  {theme.label}
                  {prefs.theme === theme.value ? <Icon name="check" size={15} /> : null}
                </span>
                <span className="theme-card__desc">{theme.description}</span>
              </button>
            ))}
          </div>

          <div className="settings__row">
            <div className="settings__row-label">
              <span>Accent</span>
              <span className="settings__hint">Used for actions, progress and focus states.</span>
            </div>
            <div className="accent-row">
              {ACCENT_OPTIONS.map((accent) => (
                <button
                  key={accent.value}
                  className={`accent-swatch${prefs.accent === accent.value ? ' is-active' : ''}`}
                  onClick={() => preferences.update('accent', accent.value)}
                  aria-pressed={prefs.accent === accent.value}
                  aria-label={`${accent.label} accent`}
                  title={accent.label}
                >
                  <span className="accent-swatch__dot" style={{ background: accent.swatch }} />
                  {accent.label}
                </button>
              ))}
            </div>
          </div>

          <div className="settings__stack">
            <Toggle
              label="Reduce motion"
              description="Turn off slide transitions, hover lifts and the featured carousel's auto-advance."
              checked={prefs.reduceMotion}
              onChange={(value) => preferences.update('reduceMotion', value)}
            />
            <Toggle
              label="Rotate featured anime"
              description="Let the homepage hero move on to the next pick on its own."
              checked={prefs.heroMotion}
              onChange={(value) => preferences.update('heroMotion', value)}
            />
          </div>
        </section>

        <section className="settings__group">
          <div className="settings__group-head">
            <span className="eyebrow">Playback</span>
            <h2>Watching</h2>
            <p>Controls ASH applies to its own player.</p>
          </div>

          <div className="settings__stack">
            <div className="settings__row">
              <div className="settings__row-label">
                <span>Default audio</span>
                <span className="settings__hint">Applied when a new episode page opens.</span>
              </div>
              <Segmented<AudioPref>
                label="Default audio"
                value={prefs.defaultAudio}
                onChange={(value) => preferences.update('defaultAudio', value)}
                options={[
                  { value: 'sub', label: 'SUB', icon: <Icon name="subtitles" size={14} /> },
                  { value: 'dub', label: 'DUB', icon: <Icon name="mic" size={14} /> },
                ]}
              />
            </div>

            <Toggle
              label="Autoplay next episode"
              description="When an episode ends, ASH queues the next one."
              checked={prefs.autoplayNext}
              onChange={(value) => preferences.update('autoplayNext', value)}
            />

            <div className={`settings__row${prefs.autoplayNext ? '' : ' is-disabled'}`}>
              <div className="settings__row-label">
                <span>Autoplay countdown</span>
                <span className="settings__hint">How long to wait before the next episode starts.</span>
              </div>
              <Select
                label="Autoplay countdown"
                hideLabel
                value={String(prefs.autoplayCountdown)}
                onChange={(value) => preferences.update('autoplayCountdown', Number(value))}
                options={[5, 8, 12, 20].map((seconds) => ({
                  value: String(seconds),
                  label: `${seconds} seconds`,
                }))}
              />
            </div>

            <div className="settings__row">
              <div className="settings__row-label">
                <span>Playback speed</span>
                <span className="settings__hint">The player remembers your last choice too.</span>
              </div>
              <Select
                label="Playback speed"
                hideLabel
                value={String(prefs.playbackRate)}
                onChange={(value) => preferences.update('playbackRate', Number(value))}
                options={[0.75, 1, 1.25, 1.5, 2].map((rate) => ({
                  value: String(rate),
                  label: rate === 1 ? 'Normal' : `${rate}×`,
                }))}
              />
            </div>

            <Toggle
              label="Save playback progress"
              description="Write your place to this browser every few seconds so Continue watching stays current."
              checked={prefs.saveProgress}
              onChange={(value) => preferences.update('saveProgress', value)}
            />
          </div>
        </section>

        <section className="settings__group">
          <div className="settings__group-head">
            <span className="eyebrow">Catalogue</span>
            <h2>Titles & reading</h2>
            <p>How ASH names things, and how much it gives away.</p>
          </div>

          <div className="settings__stack">
            <div className="settings__row">
              <div className="settings__row-label">
                <span>Title language</span>
                <span className="settings__hint">Romaji keeps the original ordering of names.</span>
              </div>
              <Segmented<TitleLanguagePref>
                label="Title language"
                value={prefs.titleLanguage}
                onChange={(value) => preferences.update('titleLanguage', value)}
                options={[
                  { value: 'english', label: 'English' },
                  { value: 'romaji', label: 'Romaji' },
                ]}
              />
            </div>

            <Toggle
              label="Blur synopsis spoilers"
              description="Hide plot summaries on detail pages until you choose to reveal them."
              checked={prefs.blurSpoilers}
              onChange={(value) => preferences.update('blurSpoilers', value)}
            />
          </div>
        </section>

        <section className="settings__group">
          <div className="settings__group-head">
            <span className="eyebrow">Your data</span>
            <h2>Storage & library</h2>
            <p>
              ASH keeps everything in this browser's local storage. Export it, move it, or wipe it.
            </p>
          </div>

          <div className="stats-grid">
            <div className="stat">
              <span className="stat__value numeric">{stats.inProgress}</span>
              <span className="stat__label">In progress</span>
            </div>
            <div className="stat">
              <span className="stat__value numeric">{stats.watchlist}</span>
              <span className="stat__label">Watchlist</span>
            </div>
            <div className="stat">
              <span className="stat__value numeric">{stats.favorites}</span>
              <span className="stat__label">Favourites</span>
            </div>
            <div className="stat">
              <span className="stat__value numeric">{stats.history}</span>
              <span className="stat__label">History entries</span>
            </div>
          </div>

          <div className="settings__actions">
            <button className="btn btn--ghost btn--sm" onClick={exportLibrary}>
              <Icon name="external" size={15} />
              {exported ? 'Exported' : 'Export library as JSON'}
            </button>
            <button
              className="btn btn--ghost btn--sm"
              onClick={() => {
                clearApiCache();
                setCacheCleared(true);
                window.setTimeout(() => setCacheCleared(false), 2600);
              }}
            >
              <Icon name="reload" size={15} />
              {cacheCleared ? 'Cache cleared' : 'Clear cached API responses'}
            </button>
          </div>

          <div className="settings__danger">
            <div className="settings__danger-row">
              <span>Watch progress</span>
              <ClearAction label="Clear" onConfirm={() => library.clearProgress()} />
            </div>
            <div className="settings__danger-row">
              <span>Watch history</span>
              <ClearAction label="Clear" onConfirm={() => library.clearHistory()} />
            </div>
            <div className="settings__danger-row">
              <span>Recent searches</span>
              <ClearAction label="Clear" onConfirm={() => library.clearSearches()} />
            </div>
            <div className="settings__danger-row">
              <span>
                <strong>Everything</strong> — watchlist, favourites, progress and history
              </span>
              <ClearAction label="Wipe library" onConfirm={() => library.clearAll()} />
            </div>
            <div className="settings__danger-row">
              <span>Preferences</span>
              <ClearAction label="Reset to defaults" onConfirm={() => preferences.reset()} />
            </div>
          </div>

          <p className="settings__footnote">
            Storage keys: <code>ash:library:v1</code>, <code>ash:preferences:v1</code>, plus a short-lived
            <code> ash:api:</code> response cache in session storage. Nothing leaves your device except
            requests to AniList and AniFlow.
          </p>
        </section>
      </div>
    </div>
  );
}
