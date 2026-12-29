import { useMemo, useState } from 'react';
import { PageHeader } from '../components/layout/PageHeader';
import { Icon } from '../components/ui/Icon';
import { Select } from '../components/ui/Controls';
import { useDocumentTitle } from '../lib/useDocumentTitle';

const TOPICS = [
  { value: 'feedback', label: 'Feedback on the experience' },
  { value: 'bug', label: 'Something is broken' },
  { value: 'request', label: 'Anime or feature request' },
  { value: 'rights', label: 'Rights or takedown request' },
  { value: 'other', label: 'Something else' },
];

interface Errors {
  name?: string;
  email?: string;
  message?: string;
}

export function ContactPage() {
  useDocumentTitle('Contact');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('feedback');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);

  const topicLabel = useMemo(
    () => TOPICS.find((entry) => entry.value === topic)?.label ?? 'Message',
    [topic],
  );

  const subject = `[ASH] ${topicLabel}`;
  const body = `From: ${name} <${email}>\nTopic: ${topicLabel}\n\n${message}`;
  const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const validate = (): boolean => {
    const next: Errors = {};
    if (name.trim().length < 2) next.name = 'Please tell us what to call you.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) next.email = 'That email does not look complete.';
    if (message.trim().length < 20) next.message = 'A little more detail helps — at least 20 characters.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Contact"
        title="Say something to ASH"
        description="Bugs, requests, corrections, rights enquiries — all of it is read."
      />

      <div className="shell contact">
        <div className="contact__form-wrap">
          {sent ? (
            <div className="contact__sent" role="status">
              <span className="empty-state__glyph">
                <Icon name="check" size={22} />
              </span>
              <h2>Your message is ready</h2>
              <p>
                ASH has no mail server attached in this build, so nothing was transmitted. Your note is
                prepared below — copy it, or open it in your mail app and send it yourself.
              </p>
              <pre className="contact__preview">
                {subject}
                {'\n\n'}
                {body}
              </pre>
              <div className="contact__sent-actions">
                <button className="btn btn--primary btn--sm" onClick={copy}>
                  <Icon name={copied ? 'check' : 'list'} size={15} />
                  {copied ? 'Copied' : 'Copy message'}
                </button>
                <a className="btn btn--ghost btn--sm" href={mailto}>
                  <Icon name="mail" size={15} /> Open in mail app
                </a>
                <button
                  className="btn btn--quiet btn--sm"
                  onClick={() => {
                    setSent(false);
                    setCopied(false);
                  }}
                >
                  Write another
                </button>
              </div>
            </div>
          ) : (
            <form
              className="contact__form"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                if (!validate()) return;
                setSent(true);
              }}
            >
              <div className="field">
                <label htmlFor="contact-name">Your name</label>
                <input
                  id="contact-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Whatever you go by"
                  autoComplete="name"
                  aria-invalid={Boolean(errors.name)}
                />
                {errors.name ? <p className="field__error">{errors.name}</p> : null}
              </div>

              <div className="field">
                <label htmlFor="contact-email">Email</label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  aria-invalid={Boolean(errors.email)}
                />
                {errors.email ? <p className="field__error">{errors.email}</p> : null}
              </div>

              <Select
                label="Topic"
                value={topic}
                onChange={setTopic}
                options={TOPICS.map((entry) => ({ value: entry.value, label: entry.label }))}
              />

              <div className="field">
                <label htmlFor="contact-message">Message</label>
                <textarea
                  id="contact-message"
                  rows={7}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="What happened, which title, which page…"
                  aria-invalid={Boolean(errors.message)}
                />
                <div className="field__foot">
                  {errors.message ? <p className="field__error">{errors.message}</p> : <span />}
                  <span className="field__count numeric">{message.trim().length} chars</span>
                </div>
              </div>

              <button type="submit" className="btn btn--primary">
                Prepare message <Icon name="arrowRight" size={16} />
              </button>
            </form>
          )}
        </div>

        <aside className="contact__side">
          <div className="side-card">
            <h2 className="side-card__title">Before you write</h2>
            <ul className="bullet-list">
              <li>Playback issues usually come from one source server — switch the server on any episode page, or open the raw .m3u8 to check it in VLC.</li>
              <li>Missing anime is almost always missing from AniList, not from ASH.</li>
              <li>Include a title or URL. It saves a round trip.</li>
            </ul>
          </div>
          <div className="side-card">
            <h2 className="side-card__title">Rights & takedowns</h2>
            <p className="side-card__text">
              ASH embeds third-party streams and does not host files. Rights requests should be
              addressed to the streaming provider as well; we will remove catalogue links on request.
            </p>
            <div className="contact__rights">
              <Icon name="shield" size={16} />
              <span>Include the exact title and AniList id.</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
