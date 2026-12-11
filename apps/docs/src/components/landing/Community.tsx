import { Link } from 'react-router';
import { BMC_URL, GITHUB_URL, SPONSOR_URL } from '../../brand/links';
import { GithubIcon } from '../RepoLinks';
import { CoffeeIcon, HeartIcon } from '../site/Icons';
import { Reveal } from './Reveal';

const BASE = import.meta.env.BASE_URL;

export function Community() {
  return (
    <section className="ov-section" aria-labelledby="community">
      <div className="ov-container">
        <Reveal className="relative overflow-hidden rounded-[1.75rem] border border-line p-8 sm:p-12 dark:bg-[image:var(--gw-gradient-card)]">
          <div
            aria-hidden
            className="pointer-events-none absolute -end-24 -top-24 size-96 rounded-full bg-gw-blue-500/15 blur-3xl"
          />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 start-10 size-80 rounded-full bg-gw-mint-500/10 blur-3xl" />
          <div className="relative grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div>
              <p className="ov-eyebrow">Open source</p>
              <h2 id="community" className="ov-h2 mt-3">
                Built in the open. <span className="gw-gradient-text">Kept alive by you.</span>
              </h2>
              <p className="ov-lead mt-4 max-w-xl">
                GridWise is free and MIT licensed. Stars, issues, pull requests and sponsorships all help keep it maintained and
                growing.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="ov-btn ov-btn-secondary">
                  <GithubIcon /> Star on GitHub
                </a>
                <Link to="/contributing" className="ov-btn ov-btn-secondary">
                  Contribute
                </Link>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div className="flex flex-col gap-3">
                <a href={SPONSOR_URL} target="_blank" rel="noreferrer" className="ov-btn gw-btn-primary h-14 justify-start px-5">
                  <HeartIcon /> Sponsor on GitHub
                </a>
                <a href={BMC_URL} target="_blank" rel="noreferrer" className="ov-btn ov-btn-secondary h-14 justify-start px-5">
                  <CoffeeIcon /> Buy me a coffee
                </a>
              </div>
              <a
                href={BMC_URL}
                target="_blank"
                rel="noreferrer"
                className="hidden rounded-2xl border border-line bg-white p-2 sm:block"
                aria-label="Buy me a coffee (QR code)"
              >
                <img src={`${BASE}brand/bmc-qr.png`} alt="" width={112} height={112} loading="lazy" className="size-28" />
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
