import { Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { Icon } from '../components/ui/Icon';
import { useDocumentTitle } from '../lib/useDocumentTitle';

const PRINCIPLES = [
  {
    icon: 'layers' as const,
    title: 'The artwork leads',
    body: 'Posters and banners are the loudest thing on the page. Everything else steps back so the series can speak first.',
  },
  {
    icon: 'shield' as const,
    title: 'No account, ever',
    body: 'Your watchlist and your place in an episode live in your browser. There is no profile to create, verify or lose.',
  },
  {
    icon: 'sparkle' as const,
    title: 'Real data only',
    body: 'Every title, score and episode list comes live from AniList. If a request fails, ASH says so instead of inventing an answer.',
  },
  {
    icon: 'clock' as const,
    title: 'Built for the long watch',
    body: 'Quiet contrast, honest typography and a player that never pretends to be something it is not.',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'AniList keeps the catalogue',
    body: 'Titles, synonyms, scores, airing schedules, characters and relations are pulled from the public AniList GraphQL API and cached briefly in your browser.',
  },
  {
    number: '02',
    title: 'AniFlow resolves the stream',
    body: 'AniFlow turns the AniList id into a real HLS manifest — every source server, every audio track, WebVTT subtitles and AniSkip intro markers. ASH plays that manifest natively instead of hiding it behind an iframe.',
  },
  {
    number: '03',
    title: 'ASH remembers your place',
    body: 'The player reports playback events; ASH listens, then stores progress, history, watchlist and favourites locally so Continue watching is always current.',
  },
];

export function AboutPage() {
  useDocumentTitle('About');
  return (
    <div className="page">
      <PageHeader
        eyebrow="About"
        title="An ash-grey room for anime"
        description="ASH is an independent, cinematic front-end for the anime you already love — built around the artwork, not around an algorithm."
      />

      <div className="shell about">
        <section className="about__lede">
          <p>
            Most streaming interfaces treat anime as inventory: rows of thumbnails, badges shouting
            for attention, a hero banner that changes every four seconds whether you looked or not.
            ASH takes the opposite approach. Dark, warm and unhurried, it gives each series enough
            room to look like what it is.
          </p>
          <p>
            The name is a nod to what remains after the fire: quiet, grey, and honest about what was
            there. That is the design brief — black and charcoal surfaces, ivory type, one ember
            accent used only where it means something.
          </p>
        </section>

        <section className="about__principles">
          {PRINCIPLES.map((principle) => (
            <article key={principle.title} className="principle">
              <span className="principle__icon">
                <Icon name={principle.icon} size={18} />
              </span>
              <h2>{principle.title}</h2>
              <p>{principle.body}</p>
            </article>
          ))}
        </section>

        <section className="about__how">
          <div className="section-head">
            <div className="section-head__text">
              <span className="eyebrow">How it works</span>
              <h2 className="section-head__title">Three moving parts</h2>
            </div>
          </div>
          <div className="steps">
            {STEPS.map((step) => (
              <article key={step.number} className="step">
                <span className="step__number numeric">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="about__credits">
          <div>
            <span className="eyebrow">Credits</span>
            <h2>Standing on real infrastructure</h2>
            <p>
              Metadata, imagery and community scores are provided by{' '}
              <a className="text-link" href="https://anilist.co" target="_blank" rel="noreferrer noopener">
                AniList
              </a>
              , the best-maintained open anime database there is. Episode streaming is delivered by{' '}
              <a className="text-link" href="https://api.aniflow.cc" target="_blank" rel="noreferrer noopener">
                AniFlow
              </a>
              . ASH hosts no video files of its own and claims no ownership of the series shown.
            </p>
            <p>
              If you are a rights holder and want something removed from the catalogue, the contact
              page is the fastest route.
            </p>
          </div>
          <div className="about__cta">
            <Link to="/explore" className="btn btn--primary">
              Explore the catalogue <Icon name="arrowRight" size={16} />
            </Link>
            <Link to="/contact" className="btn btn--ghost">
              Contact ASH
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
