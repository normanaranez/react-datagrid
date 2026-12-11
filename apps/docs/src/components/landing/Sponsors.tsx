import { SPONSOR_URL } from '../../brand/links';
import { SPONSOR_TIERS, type SponsorTier } from '../../brand/sponsors';
import { HeartIcon } from '../site/Icons';
import { Reveal } from './Reveal';

const BASE = import.meta.env.BASE_URL;

const slot = {
  lg: 'h-32 min-w-64 text-lg',
  md: 'h-24 min-w-48 text-base',
  sm: 'h-16 min-w-36 text-sm',
} as const;

function Tier({ tier, n }: { tier: SponsorTier; n: number }) {
  const id = `sponsor-tier-${tier.name.toLowerCase()}`;
  return (
    <Reveal delay={n}>
      <div role="group" aria-labelledby={id} className="flex flex-col items-center gap-4">
        <h3 id={id} className="text-xs font-semibold tracking-[0.16em] text-fg-muted uppercase">
          {tier.name}
        </h3>
        <ul className="flex flex-wrap justify-center gap-3">
          {tier.sponsors.map((s) => (
            <li key={s.name}>
              <a
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className={`gw-card flex items-center justify-center px-6 font-semibold text-heading ${slot[tier.size]}`}
              >
                {s.logo ? <img src={`${BASE}${s.logo}`} alt={s.name} className="max-h-[60%] max-w-full" loading="lazy" /> : s.name}
              </a>
            </li>
          ))}
          <li>
            <a
              href={SPONSOR_URL}
              target="_blank"
              rel="noreferrer"
              className={`group flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line-strong px-6 text-fg-muted transition-colors hover:border-link hover:text-link ${slot[tier.size]}`}
            >
              <span className="flex items-center gap-2 font-semibold">
                <span className="text-gw-blue-700 transition-transform group-hover:scale-110 dark:text-gw-mint-400">
                  <HeartIcon />
                </span>
                Become a {tier.one}
              </span>
              {tier.sponsors.length === 0 && tier.size !== 'sm' && (
                <span aria-hidden className="text-xs">
                  Your logo here
                </span>
              )}
            </a>
          </li>
        </ul>
      </div>
    </Reveal>
  );
}

/** Sponsor tiers on the home page. Empty tiers invite sponsors instead of showing logos. */
export function Sponsors() {
  return (
    <section className="ov-section" aria-labelledby="sponsors">
      <div className="ov-container">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="ov-eyebrow">Backed by</p>
          <h2 id="sponsors" className="ov-h2 mt-3">
            Sponsors
          </h2>
          <p className="ov-lead mt-4">
            Sponsors keep GridWise free, maintained and moving forward. Your logo could be the first one here.
          </p>
        </Reveal>
        <div className="mt-12 flex flex-col gap-12">
          {SPONSOR_TIERS.map((tier, n) => (
            <Tier key={tier.name} tier={tier} n={n} />
          ))}
        </div>
      </div>
    </section>
  );
}
