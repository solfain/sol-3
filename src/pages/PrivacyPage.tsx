import { Link } from 'react-router-dom';
import { LegalPage, type LegalSection } from '../components/layout/LegalPage';

const sections: LegalSection[] = [
  {
    id: 'summary',
    title: 'The short version',
    body: (
      <>
        <p>
          ASH has no accounts, no analytics, no advertising and no server-side profile of you. What you
          watch and save lives in your own browser's local storage. The only network requests ASH makes
          are to AniList (for anime metadata) and AniFlow (for episode streams).
        </p>
      </>
    ),
  },
  {
    id: 'stored',
    title: 'What is stored on your device',
    body: (
      <>
        <p>ASH writes the following keys to this browser's local storage:</p>
        <ul>
          <li>
            <code>ash:library:v1</code> — your watchlist, favourites, watch progress (title, episode,
            seconds), watch history and recent search terms.
          </li>
          <li>
            <code>ash:preferences:v1</code> — theme, accent colour, title language, audio preference,
            autoplay and motion settings.
          </li>
        </ul>
        <p>
          A short-lived response cache is kept in <code>session storage</code> under keys beginning with
          <code> ash:api:</code>, so repeated page loads do not hit the public AniList API more than
          necessary. It is discarded when the tab closes.
        </p>
        <p>
          This data never reaches an ASH server. It is readable by anyone with access to this browser
          profile — as with any local storage — so avoid using a shared machine for a private watchlist.
        </p>
      </>
    ),
  },
  {
    id: 'not-collected',
    title: 'What ASH does not collect',
    body: (
      <>
        <ul>
          <li>No name, email or password — there is no registration.</li>
          <li>No analytics, session recording, fingerprinting or ad identifiers.</li>
          <li>No ASH-issued cookies. The site itself sets none.</li>
          <li>No server logs of your viewing, because ASH has no application server for this data.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'third-parties',
    title: 'Third-party services',
    body: (
      <>
        <p>
          Metadata and artwork are fetched from AniList. Their API receives the ordinary information any
          web request sends, including your IP address and browser details, and is subject to the{' '}
          <a className="text-link" href="https://anilist.co" target="_blank" rel="noreferrer noopener">
            AniList
          </a>{' '}
          privacy policy.
        </p>
        <p>
          Episodes are streamed from AniFlow (<code>api.aniflow.cc</code>), which resolves and
          proxies the HLS manifest and its segments. That is a separate service and it sees the
          request for the episode you watch; ASH fetches nothing until you open an episode page,
          and keeps your progress locally. AniFlow may log those requests on its side; ASH cannot see
          or control that.
        </p>
        <p>
          Images are served from AniList's CDN. Fonts are bundled with the site — no Google Fonts request
          is made.
        </p>
      </>
    ),
  },
  {
    id: 'control',
    title: 'Your controls',
    body: (
      <>
        <p>
          Open <Link className="text-link" to="/settings">Settings</Link> to export your library as JSON,
          clear watch progress, clear history, clear cached API responses, or wipe everything. Clearing
          browser storage for this site has the same effect.
        </p>
        <p>
          Disabling “Save playback progress” stops ASH writing progress at all; the rest of the library
          keeps working.
        </p>
      </>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: (
      <p>
        ASH is not directed at children under 13 and does not knowingly retain personal data from them.
        Adult entries are filtered out of catalogue queries (<code>isAdult: false</code>).
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: (
      <p>
        If this policy changes, the date at the top of the page changes with it. Because ASH holds no
        contact list, changes are only announced here.
      </p>
    ),
  },
];

export function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      description="ASH is built to know as little about you as possible. This page is the whole of it."
      updated="29 December 2026"
      sections={sections}
    />
  );
}
