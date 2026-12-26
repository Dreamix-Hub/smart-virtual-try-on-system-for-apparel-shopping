import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="26 December 2026">
      <p>
        This policy explains what SENEXA collects, why, and the choices you have. In short: your photos are used to make
        your try-ons, and your history is private to your account.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your name, email address, and your Google profile basics if you sign in with Google.</li>
        <li><strong>Photos:</strong> the photos of yourself and of garments that you upload.</li>
        <li><strong>Try-on history:</strong> the results we generate for you.</li>
        <li><strong>Purchases:</strong> which credit packs you bought and when. Card and wallet details are handled by our payment provider, not stored by us.</li>
        <li><strong>API usage:</strong> if you use the developer API, a log of requests per API key.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To create your try-ons and show you your history.</li>
        <li>To manage your account, credits and purchases.</li>
        <li>To keep the service secure and fix problems.</li>
      </ul>
      <p>We don&apos;t sell your personal data, and we don&apos;t use your photos in advertising.</p>

      <h2>Who can see your photos</h2>
      <p>
        Your photos and try-on results are visible only to you when you&apos;re signed in. A small number of our staff can
        access them when needed to fix a failed try-on or investigate abuse.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>You can ask us for a copy of your data, or ask us to correct or delete it.</li>
        <li>You can close your account at any time.</li>
      </ul>

      <h2>Contact</h2>
      <p>
        Questions about privacy? <Link href="/contact">Contact us</Link>.
      </p>
    </LegalPage>
  );
}
