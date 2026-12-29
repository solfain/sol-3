import { LegalPage, type LegalSection } from '../components/layout/LegalPage';

const sections: LegalSection[] = [
  {
    id: 'acceptance',
    title: 'Using ASH',
    body: (
      <p>
        ASH is a free interface for browsing anime metadata and watching episodes through an embedded
        third-party player. By using the site you accept these terms. If any part of them does not sit
        right with you, please do not use ASH.
      </p>
    ),
  },
  {
    id: 'what-ash-is',
    title: 'What ASH is — and is not',
    body: (
      <>
        <ul>
          <li>
            ASH does not host, upload, encode, store or distribute video files. Episodes are embedded
            from the Yenime player, a separate service with its own terms.
          </li>
          <li>
            Catalogue data — titles, episode counts, scores, artwork — is provided by AniList and belongs
            to its respective owners.
          </li>
          <li>
            ASH provides no guarantee that a given episode is available. Sources change, break and go
            away without notice.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'use',
    title: 'Acceptable use',
    body: (
      <>
        <p>You agree not to:</p>
        <ul>
          <li>use ASH to break the law in your jurisdiction, or to redistribute streams;</li>
          <li>attempt to overload, scrape at abusive rates, or reverse-engineer the service;</li>
          <li>circumvent geographic or licensing restrictions placed by the player or its sources;</li>
          <li>frame, mirror or resell ASH's interface as your own product.</li>
        </ul>
        <p>
          Access may be limited or blocked where usage threatens availability for everyone else — for
          example by aggressive automation against the public AniList API through the browser client.
        </p>
      </>
    ),
  },
  {
    id: 'ip',
    title: 'Intellectual property',
    body: (
      <>
        <p>
          All series, films, artwork, names and marks shown belong to their studios, licensors and
          creators. ASH claims no rights over them. They appear here as catalogue information and as
          embedded playback that the underlying provider serves.
        </p>
        <p>
          The ASH name, wordmark, interface design and original written copy are the project's own work.
          If you are a rights holder and believe a listing should not appear, contact ASH with the title
          and AniList id and it will be removed.
        </p>
      </>
    ),
  },
  {
    id: 'availability',
    title: 'Availability, changes and warranty',
    body: (
      <p>
        ASH is provided “as is” and without warranty of any kind. The site may change, break, or go
        offline; features may be removed; the catalogue depends entirely on an external API. To the
        extent permitted by law, ASH is not liable for any loss arising from use of the site, including
        lost watch progress — keep an export if your library matters to you.
      </p>
    ),
  },
  {
    id: 'local-data',
    title: 'Your local data',
    body: (
      <p>
        Watchlists, favourites, progress and settings are stored in your browser. ASH cannot recover
        them: clearing site data, using private browsing, or switching devices will not carry them over.
        Export your library from Settings if you want a copy.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: (
      <p>
        These terms may be updated occasionally; the date at the top will change. Continued use after an
        update means the new version applies.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Corrections, takedown requests and questions go through the Contact page. Include the exact
        title and, where possible, the AniList id so it can be verified quickly.
      </p>
    ),
  },
];

export function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of Service"
      description="Plain-language terms covering what ASH is, where the content comes from, and what to expect."
      updated="29 December 2026"
      sections={sections}
    />
  );
}
