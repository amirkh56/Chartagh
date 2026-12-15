'use client';
import { Reveal, Tilt, Magnetic } from './motion';
import { Arrow, Pattern } from './Ornaments';
import { useLang } from './Lang';
import ContactLinks, { CONTACTS, EMAIL } from './ContactLinks';

const TG = CONTACTS.find((c) => c.key === 'telegram');
const IG = CONTACTS.find((c) => c.key === 'instagram');

export default function ContactForm() {
  const { t } = useLang();
  const c = t.contact;

  return (
    <section className="contact container">
      <div className="contact__hub">
        <Reveal>
          <div className="tg-card">
            <Pattern name="herati" className="tg-card__pat" />
            <div className="tg-card__top">
              <span className="tg-card__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M21.5 4.2 2.9 11.4c-1 .4-1 1.8.1 2.1l4.7 1.5 1.8 5.6c.3.9 1.4 1.1 2 .4l2.6-2.7 4.9 3.6c.8.6 1.9.1 2.1-.8L24 5.6c.3-1.1-.8-2-1.9-1.6ZM9.6 14.6l8.6-7.3-6.8 8.6-.4 3.4-1.4-4.7Z" />
                </svg>
              </span>
              <span className="tg-card__badge">{c.tgBadge}</span>
            </div>
            <h2 className="tg-card__title">{c.tgTitle}</h2>
            <p className="tg-card__desc">{c.tgDesc}</p>
            <div className="tg-card__actions">
              <Magnetic>
                <a href={TG.href} target="_blank" rel="noopener noreferrer" className="btn btn--primary">
                  <span>{c.tgCta}</span>
                  <Arrow />
                </a>
              </Magnetic>
              <a href={TG.href} target="_blank" rel="noopener noreferrer" className="tg-card__handle" dir="ltr">
                {TG.text} ↗
              </a>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="channel-grid" aria-label={c.otherTitle}>
            <a href={IG.href} target="_blank" rel="noopener noreferrer" className="channel-card">
              <span className="channel-card__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4.2" />
                  <circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" stroke="none" />
                </svg>
              </span>
              <div className="channel-card__body">
                <h3>{c.igLabel}</h3>
                <p>{c.igDesc}</p>
                <span className="channel-card__handle" dir="ltr">
                  @{IG.text} ↗
                </span>
              </div>
            </a>

            <a href={`mailto:${EMAIL}`} className="channel-card">
              <span className="channel-card__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2.5" y="5" width="19" height="14" rx="3" />
                  <path d="m3.5 7 8.5 6.2L20.5 7" strokeLinejoin="round" />
                </svg>
              </span>
              <div className="channel-card__body">
                <h3>{c.emailLabel}</h3>
                <p>{c.emailDesc}</p>
                <span className="channel-card__handle" dir="ltr">
                  {EMAIL} ↗
                </span>
              </div>
            </a>
          </div>
        </Reveal>
      </div>

      <aside className="contact__aside">
        <Reveal delay={0.12}>
          <Tilt className="info-card">
            <Pattern name="boteh" className="info-card__pat" />
            <h2 className="info-card__h">{c.direct}</h2>
            <ContactLinks />
            <p>{c.directText}</p>
            <ul>
              {c.info.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Tilt>
        </Reveal>
      </aside>
    </section>
  );
}
