export interface Sponsor {
  name: string;
  url: string;
  /** Path under `public/`, e.g. `sponsors/acme.svg`. Without one, the name is shown. */
  logo?: string;
}

export interface SponsorTier {
  /** Plural heading, e.g. "Champions". */
  name: string;
  /** Singular, for "Become a …". */
  one: string;
  size: 'lg' | 'md' | 'sm';
  sponsors: Sponsor[];
}

/** Highest tier first. Add sponsors here; an empty tier shows an invitation instead. */
export const SPONSOR_TIERS: SponsorTier[] = [
  { name: 'Champions', one: 'Champion', size: 'lg', sponsors: [] },
  { name: 'Partners', one: 'Partner', size: 'md', sponsors: [] },
  { name: 'Backers', one: 'Backer', size: 'sm', sponsors: [] },
];
