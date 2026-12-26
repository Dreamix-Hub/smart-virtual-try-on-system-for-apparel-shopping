import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { FREE_TRYONS } from "@/lib/pricing";

export const metadata: Metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="26 December 2026">
      <p>
        These terms explain how you can use SENEXA, the virtual try-on service for kurtas, waistcoats and shalwar
        kameez. By creating an account you agree to them.
      </p>

      <h2>1. Your account</h2>
      <ul>
        <li>You need an account to use try-ons. You can sign up with email and password, or with Google.</li>
        <li>Keep your login details safe. You are responsible for activity on your account.</li>
        <li>Give accurate information and keep your email address up to date.</li>
      </ul>

      <h2>2. Credits</h2>
      <ul>
        <li>One credit buys one try-on. New accounts receive {FREE_TRYONS} free credits.</li>
        <li>You can buy more credits in packs, priced in Pakistani rupees. Packs are one-off purchases, not subscriptions.</li>
        <li>Purchased credits do not expire.</li>
        <li>Credits are shared between the website and the developer API, and can&apos;t be transferred to another account or exchanged for cash.</li>
      </ul>

      <h2>3. Photos you upload</h2>
      <ul>
        <li>Only upload photos of yourself, or of someone who has agreed to it.</li>
        <li>You keep ownership of your photos. You give us permission to process them to create your try-ons.</li>
        <li>Don&apos;t upload content that is illegal, sexual, or that infringes someone else&apos;s rights.</li>
      </ul>
      <p>
        How we handle your photos and data is described in the <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>4. Try-on results</h2>
      <p>
        Results are generated images that show how a garment may look on you. Fit, colour and fabric can differ from the
        real garment, so use results as a guide, not a guarantee.
      </p>

      <h2>5. Developer API</h2>
      <ul>
        <li>API keys are personal to your account. Keep them secret and rotate them if they leak.</li>
        <li>API try-ons use credits from the same wallet as the website.</li>
        <li>Don&apos;t use the API to overload the service or to process photos of people without their consent.</li>
      </ul>

      <h2>6. Ending your account</h2>
      <p>
        You can stop using SENEXA at any time. We may suspend accounts that break these terms.
      </p>

      <h2>7. Changes and contact</h2>
      <p>
        We may update these terms. We will tell you about important changes before they apply. Questions?{" "}
        <Link href="/contact">Contact us</Link>.
      </p>
    </LegalPage>
  );
}
