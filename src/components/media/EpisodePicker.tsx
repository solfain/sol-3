import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AnimeDetail } from '../../api/types';
import { episodeTitle } from '../../lib/episodes';
import { Icon } from '../ui/Icon';

interface Props {
  anime: AnimeDetail;
  total: number;
  activeEpisode?: number;
  progressEpisode?: number | null;
  chunkSize?: number;
}

export function EpisodePicker({ anime, total, activeEpisode, progressEpisode, chunkSize = 50 }: Props) {
  const [chunk, setChunk] = useState(0);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    if (activeEpisode) setChunk(Math.floor((activeEpisode - 1) / chunkSize));
  }, [activeEpisode, chunkSize]);

  useEffect(() => {
    setChunk((current) => Math.min(current, Math.max(0, Math.ceil(total / chunkSize) - 1)));
  }, [total, chunkSize]);

  const chunks = Math.max(1, Math.ceil(total / chunkSize));

  const rangeOptions = useMemo(
    () =>
      Array.from({ length: chunks }, (_, index) => ({
        index,
        start: index * chunkSize + 1,
        end: Math.min(total, (index + 1) * chunkSize),
      })),
    [chunks, chunkSize, total],
  );

  const numbers = useMemo(() => {
    const all = Array.from({ length: total }, (_, index) => index + 1);
    const term = filter.trim().toLowerCase();
    if (!term) return all.slice(chunk * chunkSize, (chunk + 1) * chunkSize);
    return all.filter((number) => {
      if (String(number) === term) return true;
      const title = episodeTitle(anime, number);
      return title ? title.toLowerCase().includes(term) : false;
    });
  }, [anime, chunk, chunkSize, filter, total]);

  if (total <= 0) return null;

  return (
    <section className="episodes" id="episodes">
      <div className="episodes__head">
        <div>
          <span className="eyebrow">Watch</span>
          <h2 className="episodes__title">Episodes</h2>
        </div>
        <div className="episodes__tools">
          {total > 12 ? (
            <div className="episodes__filter">
              <Icon name="search" size={14} />
              <input
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="Find episode…"
                aria-label="Find an episode by number or title"
              />
            </div>
          ) : null}
          <span className="episodes__count numeric">{total} available</span>
        </div>
      </div>

      {chunks > 1 ? (
        <div className="episodes__ranges">
          {rangeOptions.map((range) => (
            <button
              key={range.index}
              className={`chip chip--hover${chunk === range.index ? ' chip--accent' : ''}`}
              onClick={() => setChunk(range.index)}
            >
              {range.start}–{range.end}
            </button>
          ))}
        </div>
      ) : null}

      <div className="episodes__grid">
        {numbers.map((number) => {
          const title = episodeTitle(anime, number);
          const isActive = activeEpisode === number;
          const isProgress = !isActive && progressEpisode === number;
          return (
            <Link
              key={number}
              to={`/watch/${anime.id}/${number}`}
              className={`episode-btn${isActive ? ' is-active' : ''}${isProgress ? ' is-progress' : ''}`}
              title={title ?? `Episode ${number}`}
            >
              <span className="episode-btn__num numeric">
                {isActive ? <Icon name="play" size={12} /> : String(number).padStart(2, '0')}
              </span>
              <span className="episode-btn__label">
                <span className="episode-btn__ep">Episode {number}</span>
                {title ? <span className="episode-btn__name">{title}</span> : null}
              </span>
              {isProgress ? <span className="episode-btn__dot" aria-label="In progress" /> : null}
            </Link>
          );
        })}
      </div>

      {numbers.length === 0 ? (
        <p className="episodes__empty">No episode matched “{filter}”. Try a different number.</p>
      ) : null}
    </section>
  );
}
