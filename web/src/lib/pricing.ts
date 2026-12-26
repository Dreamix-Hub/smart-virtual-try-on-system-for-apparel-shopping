/**
 * Pricing config: the single source for the pricing page and teasers.
 *
 * Decided: 3 free try-ons after sign-up, 1 credit = 1 try-on, credits never
 * expire, and the website and the developer API share one wallet.
 * NOT decided: pack sizes and prices. The packs below are SAMPLE numbers, and
 * the UI labels them as such while `packsArePlaceholder` is true.
 */

export const FREE_TRYONS = 3;
export const CREDITS_EXPIRE = false;

export const packsArePlaceholder = true;

export type CreditPack = {
  id: string;
  name: string;
  credits: number;
  pricePkr: number;
  blurb: string;
  featured?: boolean;
};

export const creditPacks: CreditPack[] = [
  {
    id: "starter",
    name: "Starter",
    credits: 10,
    pricePkr: 500,
    blurb: "Try a handful of outfits for one occasion.",
  },
  {
    id: "occasion",
    name: "Occasion",
    credits: 30,
    pricePkr: 1200,
    blurb: "Mehndi, nikah and walima, sorted.",
    featured: true,
  },
  {
    id: "season",
    name: "Season",
    credits: 80,
    pricePkr: 2800,
    blurb: "For the whole wedding season, or the whole family.",
  },
];

const pkr = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 });

/** "Rs 1,200" */
export function formatPkr(amount: number) {
  return `Rs ${pkr.format(amount)}`;
}

export function pricePerTryOn(pack: CreditPack) {
  return Math.round(pack.pricePkr / pack.credits);
}
