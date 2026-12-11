import { Link } from 'react-router';
import { InstallTabs } from '../InstallTabs';
import { LiveMarket } from '../overview/LiveMarket';
import { ArrowRightIcon } from '../site/Icons';

export function Hero() {
  return (
    <section className="ov-hero" aria-labelledby="hero-title">
      <div className="ov-container flex flex-col items-center text-center">
        <Link to="/advanced/row-grouping" className="ov-pill-badge transition-colors hover:border-gw-blue-500">
          <span className="ov-new">New</span>
          Row grouping &amp; aggregation
          <span aria-hidden className="text-link">
            →
          </span>
        </Link>
        <h1 id="hero-title" className="ov-title mt-6 max-w-4xl">
          The fast, flexible <span className="gw-gradient-text">React data grid</span>
        </h1>
        <p className="ov-lead mt-5 max-w-2xl">
          Sort, filter, group and scroll a hundred thousand rows of live data. Built on TanStack Table and TanStack Virtual, styled
          with Tailwind and typed from end to end. Free and MIT licensed.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to="/getting-started" className="ov-btn gw-btn-primary">
            Get started <ArrowRightIcon />
          </Link>
          <Link to="/playground" className="ov-btn ov-btn-secondary">
            Try the playground
          </Link>
        </div>
        <InstallTabs className="mt-8 w-full max-w-lg text-start" />
      </div>
      <div className="ov-container mt-14">
        <div className="ov-frame">
          <LiveMarket />
        </div>
      </div>
    </section>
  );
}
