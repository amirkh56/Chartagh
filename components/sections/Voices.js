'use client';
import { Reveal, Words } from '../motion';
import { useLang } from '../Lang';

export default function Voices() {
  const { t } = useLang();
  const v = t.voices;
  return (
    <section className="voices" id="voices">
      <div className="container">
        <header className="sec-head">
          <Reveal as="p" className="eyebrow">
            {v.eyebrow}
          </Reveal>
          <h2 className="sec-title">
            <Words text={v.title} />
          </h2>
        </header>
        <div className="voices__tags">
          {v.items.map((x, i) => (
            <Reveal as="figure" key={x.domain} className="vtag" style={{ '--i': i }} delay={i * 0.06}>
              <div className="vtag__body">
                <span className="vtag__knot" aria-hidden="true" />
                <span className="vtag__hole" aria-hidden="true" />
                <div className="vtag__inner">
                  <div className="vtag__top">
                    <div className="vtag__avatar" style={x.logo ? undefined : { background: x.color }} aria-hidden>
                      {x.logo ? <img src={x.logo} alt="" width="48" height="48" loading="lazy" /> : x.mark}
                    </div>
                    <div className="vtag__meta">
                      <p className="vtag__head">{x.project}</p>
                      <span className="vtag__domain" dir="ltr">
                        {x.domain}
                      </span>
                    </div>
                  </div>
                  <p className="vtag__who">{x.who}</p>
                  <blockquote>{x.q}</blockquote>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
