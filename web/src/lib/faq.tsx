import Link from "next/link";
import type { FaqItem } from "@/components/pricing/faq-list";
import { FREE_TRYONS } from "./pricing";

/** Pricing and product FAQ. Answers reflect decided policy only. */
export const pricingFaq: FaqItem[] = [
  {
    q: "What is a credit?",
    a: <p>One credit is one try-on: one photo of you, one garment, one result. Every result is saved to your history.</p>,
  },
  {
    q: "Is it really free to start?",
    a: <p>Yes. Every new account gets {FREE_TRYONS} free try-ons. No card is needed to sign up.</p>,
  },
  {
    q: "Do credits expire?",
    a: <p>No. Credits you buy stay in your account until you use them, so you can top up before one wedding and use the rest at the next.</p>,
  },
  {
    q: "Is this a subscription?",
    a: <p>No. You buy a credit pack once, when you need it. Nothing renews and there is no monthly fee.</p>,
  },
  {
    q: "How do I pay?",
    a: <p>Prices are in Pakistani rupees and you pay with local payment methods. The exact options are shown at checkout.</p>,
  },
  {
    q: "Can I try on clothes I found on another website?",
    a: <p>Yes. Upload a clear photo of the garment, or pick one from our catalogue. SENEXA currently supports kurtas, waistcoats and shalwar kameez.</p>,
  },
  {
    q: "What happens to my photos?",
    a: (
      <p>
        Your photos are used to create your try-ons and your history is private to your account. Read the{" "}
        <Link href="/privacy">privacy policy</Link> for details.
      </p>
    ),
  },
  {
    q: "I'm a developer or a brand. Can I use the API?",
    a: (
      <p>
        Yes. The API uses the same credits as the website: one API try-on uses one credit from your wallet. See{" "}
        <Link href="/developers">Developers</Link>.
      </p>
    ),
  },
];
