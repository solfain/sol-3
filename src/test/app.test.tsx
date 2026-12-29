import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from '../App';
import { installFetchMock } from './fixtures';

const SLOW = { timeout: 6000 };

function renderAt(path: string) {
  installFetchMock();
  window.history.pushState({}, '', path);
  const user = userEvent.setup();
  const view = render(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  );
  return { user, ...view };
}

describe('ASH — discovery', () => {
  it('renders the cinematic homepage with real feed sections', async () => {
    renderAt('/');

    const heroTitle = await screen.findByRole('heading', { level: 1, name: /Frieren/i }, SLOW);
    expect(heroTitle).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Trending right now' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Most popular' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Critically acclaimed' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Recently updated' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Play episode 1/i })).toBeInTheDocument();
  });

  it('shows a retry state instead of fake content when AniList fails', async () => {
    window.history.pushState({}, '', '/');
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ data: null, errors: [{ message: 'boom' }] }), {
        status: 500,
      })) as typeof fetch;

    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>,
    );

    expect(
      await screen.findByText(/ASH could not reach AniList/i, undefined, { timeout: 8000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Try again/i })).toBeInTheDocument();
  });
});

describe('ASH — catalogue', () => {
  it('filters the catalogue and reflects state in the URL', async () => {
    const { user } = renderAt('/explore');

    expect(await screen.findByRole('heading', { name: 'Explore every story' }, SLOW)).toBeInTheDocument();
    expect(await screen.findByDisplayValue('Most popular')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Format'), 'MOVIE');
    await waitFor(() => {
      expect(window.location.search).toContain('format=MOVIE');
    });

    await user.selectOptions(screen.getByLabelText('Format'), '');
    await waitFor(() => {
      expect(window.location.search).not.toContain('format=MOVIE');
    });
  });

  it('lists next episodes with real airing countdowns on the latest page', async () => {
    renderAt('/latest');

    expect(await screen.findByRole('heading', { name: 'Latest updates' }, SLOW)).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Next episodes' }, SLOW)).toBeInTheDocument();
    expect(await screen.findByText(/EP 8 · in/i, {}, SLOW)).toBeInTheDocument();
  });

  it('renders genre tiles and drives individual genre pages', async () => {
    const { user } = renderAt('/genres');

    expect(await screen.findByRole('heading', { name: /Every genre/i }, SLOW)).toBeInTheDocument();
    const fantasy = await screen.findByRole('link', { name: /Fantasy/i });
    await user.click(fantasy);

    await waitFor(() => expect(window.location.pathname).toBe('/genres/fantasy'));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fantasy' }, SLOW),
    ).toBeInTheDocument();
  });
});

describe('ASH — search', () => {
  it('offers instant suggestions and hands off to the results page', async () => {
    const { user } = renderAt('/');
    await screen.findByRole('heading', { level: 1, name: /Frieren/i }, SLOW);

    await user.click(screen.getByRole('button', { name: 'Search anime' }));
    const input = await screen.findByRole('textbox', { name: 'Search anime' });
    await user.type(input, 'frieren');

    const suggestions = await screen.findAllByRole('link', {
      name: /Frieren: Beyond Journey/i,
    }, SLOW);
    expect(suggestions.length).toBeGreaterThan(0);

    await user.keyboard('{Enter}');
    await waitFor(() => expect(window.location.pathname).toBe('/search'));
    expect(await screen.findByRole('heading', { name: /Results for/i })).toBeInTheDocument();
  });
});

describe('ASH — watch flow', () => {
  it('plays a real Yenime embed, tracks history and moves to the next episode', async () => {
    const { user } = renderAt('/anime/154587');

    expect(
      await screen.findByRole('heading', { level: 1, name: /Frieren/i }, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Episodes' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Recommendations' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Play episode 1/i }));

    const frame = (await screen.findByTitle(/episode 1/i, {}, SLOW)) as HTMLIFrameElement;
    expect(frame.src).toBe('https://player.yenime.net/anime/ani/154587/1');

    const stored = JSON.parse(window.localStorage.getItem('ash:library:v1') ?? '{}');
    expect(stored.history?.[0]?.anime?.id).toBe(154587);
    expect(stored.history?.[0]?.episode).toBe(1);

    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await waitFor(() => expect(window.location.pathname).toBe('/watch/154587/2'));
    expect(
      ((await screen.findByTitle(/episode 2/i)) as HTMLIFrameElement).src,
    ).toBe('https://player.yenime.net/anime/ani/154587/2');
  });

  it('switches to the dub track via the documented query parameter', async () => {
    const { user } = renderAt('/watch/154587/1');
    await screen.findByTitle(/episode 1/i, {}, SLOW);

    await user.click(screen.getByRole('button', { name: /DUB/i }));
    const dubbed = (await screen.findByTitle(/episode 1/i, {}, SLOW)) as HTMLIFrameElement;
    expect(dubbed.src).toBe('https://player.yenime.net/anime/ani/154587/1?dub=1');
  });

  it('records playback progress from Yenime player events', async () => {
    renderAt('/watch/154587/3');
    await screen.findByTitle(/episode 3/i);

    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://player.yenime.net',
        data: {
          type: 'PLAYER_EVENT',
          data: { event: 'timeupdate', currentTime: 420, duration: 1440 },
        },
      }),
    );

    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem('ash:library:v1') ?? '{}');
      expect(stored.progress?.['154587']?.position).toBe(420);
      expect(stored.progress?.['154587']?.episode).toBe(3);
    });
    expect(await screen.findByText(/Playing|Paused/)).toBeInTheDocument();
  });
});

describe('ASH — continuity', () => {
  it('carries playback progress into the library and back to the homepage', async () => {
    const { user } = renderAt('/watch/154587/3');
    await screen.findByTitle(/episode 3/i, {}, SLOW);

    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://player.yenime.net',
        data: {
          type: 'PLAYER_EVENT',
          data: { event: 'timeupdate', currentTime: 610, duration: 1440 },
        },
      }),
    );

    const libraryLink = screen
      .getAllByRole('link', { name: /My library/i })
      .find((node) => node.getAttribute('href') === '/library');
    expect(libraryLink).toBeTruthy();
    await user.click(libraryLink as HTMLElement);
    expect(await screen.findByRole('heading', { name: 'My library' }, SLOW)).toBeInTheDocument();

    const resumeLinks = (await screen.findAllByRole('link', { name: /Frieren/i })).map((node) =>
      node.getAttribute('href'),
    );
    expect(resumeLinks).toContain('/watch/154587/3');

    await user.click(screen.getAllByRole('link', { name: /ASH — home/i })[0]);
    expect(await screen.findByRole('heading', { name: 'Continue watching' }, SLOW)).toBeInTheDocument();
  });

  it('blocks playback for a title that has not aired yet', async () => {
    renderAt('/watch/999');
    expect(await screen.findByRole('heading', { name: 'Not aired yet' }, SLOW)).toBeInTheDocument();
    expect(screen.queryByTitle(/episode 1/i)).not.toBeInTheDocument();
  });
});

describe('ASH — library & settings', () => {
  it('persists a watchlist entry and surfaces it in the library', async () => {
    const { user } = renderAt('/');
    await screen.findByRole('heading', { level: 1, name: /Frieren/i }, SLOW);

    const add = screen.getAllByRole('button', { name: /Add Cowboy Bebop to watchlist/i })[0];
    await user.click(add);

    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem('ash:library:v1') ?? '{}');
      const titles = Object.values(stored.watchlist ?? {}).map(
        (entry) => (entry as { anime: { title: string } }).anime.title,
      );
      expect(titles).toContain('Cowboy Bebop');
    });

    renderAt('/library?tab=watchlist');
    expect(await screen.findByRole('heading', { name: 'My library' }, SLOW)).toBeInTheDocument();
    expect((await screen.findAllByText('Cowboy Bebop')).length).toBeGreaterThan(0);
  });

  it('applies and persists theme preferences', async () => {
    const { user } = renderAt('/settings');
    await screen.findByRole('heading', { name: 'Settings' }, SLOW);

    await user.click(screen.getByRole('button', { name: /Ink/i }));

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('ink'));
    const stored = JSON.parse(window.localStorage.getItem('ash:preferences:v1') ?? '{}');
    expect(stored.theme).toBe('ink');
  });

  it('renders the custom 404 route', async () => {
    renderAt('/a-page-that-does-not-exist');
    expect(
      await screen.findByRole('heading', { name: /drifted out of frame/i }),
    ).toBeInTheDocument();
  });
});
