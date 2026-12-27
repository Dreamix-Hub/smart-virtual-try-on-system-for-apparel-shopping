import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ApiBase } from "@/components/developers/api-base";
import { C, DocSection, DocTable, Endpoint, Example, Params } from "@/components/developers/api-reference";
import { CodeSamples } from "@/components/developers/code-samples";
import { DocsNav, type DocsNavItem } from "@/components/developers/docs-nav";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "API docs",
  description:
    "Add SENEXA virtual try-on to your store or app: API keys, try-on endpoints, errors, limits and code samples in curl, JavaScript and Python.",
};

// Keep in step with backend/routers/v1.py, backend/models/v1.py and backend/config.py.
const nav: DocsNavItem[] = [
  { id: "overview", label: "Overview" },
  { id: "quick-start", label: "Quick start" },
  { id: "authentication", label: "Authentication" },
  { id: "credits", label: "Credits" },
  { id: "photos", label: "Photos" },
  {
    id: "endpoints",
    label: "Endpoints",
    children: [
      { id: "get-account", label: "GET /account" },
      { id: "get-catalog", label: "GET /catalog" },
      { id: "post-tryons", label: "POST /tryons" },
      { id: "get-tryon", label: "GET /tryons/{id}" },
      { id: "list-tryons", label: "GET /tryons" },
    ],
  },
  { id: "tryon-object", label: "The try-on object" },
  { id: "errors", label: "Errors" },
  { id: "limits", label: "Limits" },
  { id: "usage", label: "Usage" },
];

const tryOnJson = `{
  "id": "0d9f6c1e-5a4b-4c2e-9a37-2f1b8e6d4c10",
  "status": "done",
  "category": "kurta",
  "garment_id": "8c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
  "result_url": "https://res.cloudinary.com/.../result.jpg",
  "error": null,
  "created_at": "2026-12-27T10:42:07.512Z",
  "completed_at": "2026-12-27T10:42:31.904Z"
}`;

export default function DevelopersPage() {
  return (
    <>
      <section aria-labelledby="docs-title" className="border-b border-border pb-12 pt-16 sm:pt-20">
        <Container>
          <div className="flex max-w-3xl flex-col gap-5">
            <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-eyebrow text-accent">
              <span aria-hidden="true" className="h-px w-8 bg-ornament" />
              Developers
            </p>
            <h1 id="docs-title" className="font-display text-4xl text-foreground sm:text-5xl">
              SENEXA try-on API
            </h1>
            <p className="text-lg text-muted-foreground">
              Show shoppers how a kurta, shalwar kameez or waistcoat looks on them, inside your own store or app. Send a
              photo and a garment, and get back a picture of them wearing it. API try-ons use the same credits as the
              website.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/dashboard/developers">
                  Get an API key <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <a href="#quick-start">See the code</a>
              </Button>
            </div>
          </div>
        </Container>
      </section>

      <Container className="grid gap-10 py-12 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-14">
        <aside>
          <DocsNav items={nav} />
        </aside>

        <div className="flex min-w-0 max-w-3xl flex-col gap-14 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
          <DocSection id="overview" title="Overview">
            <p>
              The API is a small JSON-over-HTTPS API. Every address below starts with <ApiBase />.
            </p>
            <ol className="flex flex-col gap-3">
              {[
                ["Get a key.", "Sign in and create one on the API keys page. It's shown once, so store it safely."],
                [
                  "Start a try-on.",
                  "Send your customer's photo and a garment from your server. It answers at once with an id.",
                ],
                [
                  "Check back.",
                  'Ask for the try-on every few seconds until its status is "done", then show the picture at result_url.',
                ],
              ].map(([title, body], i) => (
                <li key={title} className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-accent"
                  >
                    {i + 1}
                  </span>
                  <p className="pt-1">
                    <strong>{title}</strong> {body}
                  </p>
                </li>
              ))}
            </ol>
            <p>
              Your customers&apos; photos and results are private to your account: other accounts and other
              people&apos;s keys can&apos;t see them.
            </p>
          </DocSection>

          <section id="quick-start" aria-label="Quick start" className="scroll-mt-28">
            <CodeSamples docsLink={false} />
          </section>

          <DocSection id="authentication" title="Authentication">
            <p>
              Send your key with every request, in the <C>Authorization</C> header:
            </p>
            <Example title="Header" code={"Authorization: Bearer snx_live_..."} />
            <p>
              If your platform can&apos;t set that header, <C>X-API-Key: snx_live_...</C> works too. Signing in to the
              website doesn&apos;t give access to the API: only a key does.
            </p>
            <p>
              <strong>Keep keys on your server.</strong> Anyone with a key can spend your credits, so never put one in a
              web page, a mobile app or a public repository. Your shop&apos;s page sends the photo to your server, and
              your server calls SENEXA. If a key leaks, revoke it on the{" "}
              <Link href="/dashboard/developers" className="text-accent underline underline-offset-4">
                API keys page
              </Link>
              : it stops working at once. You can have up to 10 active keys, for example one per shop or app.
            </p>
          </DocSection>

          <DocSection id="credits" title="Credits">
            <p>
              Each try-on costs <strong>1 credit</strong>, taken from your account&apos;s wallet when the try-on starts.
              It&apos;s the same wallet as the website, so credits you{" "}
              <Link href="/pricing" className="text-accent underline underline-offset-4">
                buy in rupees
              </Link>{" "}
              work in both places. If a try-on fails, the credit comes back automatically. Checking on try-ons, listing
              them and the catalogue are free.
            </p>
            <p>
              When the wallet is empty, starting a try-on answers <C>402</C> with the code <C>INSUFFICIENT_CREDITS</C>.
              Check your balance any time with <C>GET /account</C>.
            </p>
          </DocSection>

          <DocSection id="photos" title="Photos">
            <ul className="flex list-disc flex-col gap-2 pl-5">
              <li>JPEG, PNG or WebP, up to 5 MB each.</li>
              <li>
                Photos are turned upright (using the phone&apos;s rotation) and resized to 768 × 1024. Send portrait
                photos close to 3:4: other shapes are stretched to fit.
              </li>
              <li>
                <strong>Customer photo:</strong> one person, facing the camera, with the upper body in view.
              </li>
              <li>
                <strong>Garment photo:</strong> the garment on its own, on a plain background or with a transparent
                background (it becomes white). Or skip the photo and use a garment from the catalogue.
              </li>
            </ul>
          </DocSection>

          <DocSection id="endpoints" title="Endpoints">
            <p>
              Every answer is JSON with <C>&quot;status&quot;: true</C> and the result in <C>data</C>. Errors are
              described under{" "}
              <a href="#errors" className="text-accent underline underline-offset-4">
                Errors
              </a>
              .
            </p>

            <Endpoint
              id="get-account"
              method="GET"
              path="/account"
              summary="Check that a key works and see how many credits it can spend."
            >
              <Example
                title="Answer"
                code={`{
  "status": true,
  "data": {
    "credit_balance": 42,
    "key_name": "Daraz store"
  }
}`}
              />
            </Endpoint>

            <Endpoint
              id="get-catalog"
              method="GET"
              path="/catalog"
              summary="Garments you can try on without sending a garment photo. Pass a garment's id as garment_id when you start a try-on."
            >
              <Params
                title="Query parameters"
                params={[
                  {
                    name: "category",
                    type: "string",
                    children: (
                      <>
                        Only this kind: <C>kurta</C>, <C>shalwar_kameez</C> or <C>waistcoat</C>.
                      </>
                    ),
                  },
                ]}
              />
              <Example
                title="Answer"
                code={`{
  "status": true,
  "data": [
    {
      "id": "8c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
      "name": "Plum embroidered kurta",
      "description": "Band collar and embroidered placket, worn over cream trousers.",
      "category": "kurta",
      "image_url": "https://your-senexa-address/api/catalog/kurta-plum/image"
    }
  ]
}`}
              />
            </Endpoint>

            <Endpoint
              id="post-tryons"
              method="POST"
              path="/tryons"
              summary={
                <>
                  Start a try-on (1 credit). Send it as <C>multipart/form-data</C>, with the customer&apos;s photo and
                  either a catalogue garment or a garment photo. It answers <C>202</C> straight away with the try-on in{" "}
                  <C>pending</C> status; the picture is made in the background.
                </>
              }
            >
              <Params
                title="Form fields"
                params={[
                  { name: "person_image", type: "file", required: true, children: "Your customer's photo." },
                  {
                    name: "garment_id",
                    type: "string",
                    children: (
                      <>
                        A garment from <C>GET /catalog</C>. Send this <em>or</em> <C>garment_image</C>.
                      </>
                    ),
                  },
                  { name: "garment_image", type: "file", children: "A photo of the garment, with category." },
                  {
                    name: "category",
                    type: "string",
                    children: (
                      <>
                        What the garment photo shows: <C>kurta</C>, <C>shalwar_kameez</C> or <C>waistcoat</C>. Needed
                        with <C>garment_image</C>; ignored with <C>garment_id</C>.
                      </>
                    ),
                  },
                ]}
              />
              <Example
                title="Answer (202)"
                code={`{
  "status": true,
  "data": {
    "id": "0d9f6c1e-5a4b-4c2e-9a37-2f1b8e6d4c10",
    "status": "pending",
    "category": "kurta",
    "garment_id": null,
    "result_url": null,
    "error": null,
    "created_at": "2026-12-27T10:42:07.512Z",
    "completed_at": null
  }
}`}
              />
            </Endpoint>

            <Endpoint
              id="get-tryon"
              method="GET"
              path="/tryons/{id}"
              summary={
                <>
                  One try-on. Call it every 2 to 5 seconds after starting one, until <C>status</C> is <C>done</C> or{" "}
                  <C>failed</C>. Try-ons of other accounts answer <C>404</C>.
                </>
              }
            >
              <Example title="Answer" code={`{\n  "status": true,\n  "data": ${tryOnJson.replace(/\n/g, "\n  ")}\n}`} />
            </Endpoint>

            <Endpoint
              id="list-tryons"
              method="GET"
              path="/tryons"
              summary="Your account's try-ons, from the website and the API, newest first."
            >
              <Params
                title="Query parameters"
                params={[
                  { name: "limit", type: "integer", children: "How many, 1 to 100. Default 20." },
                  {
                    name: "before",
                    type: "string",
                    children: (
                      <>
                        For the next page, pass the <C>next_before</C> of the page you have. It is <C>null</C> on the
                        last page.
                      </>
                    ),
                  },
                ]}
              />
              <Example
                title="Answer"
                code={`{
  "status": true,
  "data": {
    "items": [ { "id": "0d9f6c1e-...", "status": "done", ... } ],
    "next_before": "0d9f6c1e-5a4b-4c2e-9a37-2f1b8e6d4c10"
  }
}`}
              />
            </Endpoint>
          </DocSection>

          <DocSection id="tryon-object" title="The try-on object">
            <Params
              title="Fields"
              params={[
                { name: "id", type: "string", children: "The try-on's id." },
                {
                  name: "status",
                  type: "string",
                  children: (
                    <>
                      <C>pending</C> (started, photos being prepared), <C>processing</C> (the picture is being made),{" "}
                      <C>done</C> or <C>failed</C>. It only moves forward.
                    </>
                  ),
                },
                {
                  name: "category",
                  type: "string",
                  children: (
                    <>
                      <C>kurta</C>, <C>shalwar_kameez</C> or <C>waistcoat</C>.
                    </>
                  ),
                },
                { name: "garment_id", type: "string | null", children: "The catalogue garment, if one was used." },
                {
                  name: "result_url",
                  type: "string | null",
                  children: (
                    <>
                      The picture of your customer wearing the garment, once <C>done</C>. Save a copy if you need to
                      keep it.
                    </>
                  ),
                },
                {
                  name: "error",
                  type: "string | null",
                  children: (
                    <>
                      Why it failed, once <C>failed</C>, in words you can show your customer. The credit has already
                      been refunded.
                    </>
                  ),
                },
                { name: "created_at", type: "string", children: "When it started (ISO 8601, UTC)." },
                { name: "completed_at", type: "string | null", children: "When it finished." },
              ]}
            />
            <p>
              A try-on that hasn&apos;t finished after 10 minutes is marked <C>failed</C> and refunded.
            </p>
          </DocSection>

          <DocSection id="errors" title="Errors">
            <p>
              Errors answer with an HTTP status of 400 or more, <C>&quot;status&quot;: false</C>, a fixed <C>code</C> to
              check in your code, and a <C>message</C> you can show or log:
            </p>
            <Example
              title="Error answer (402)"
              code={`{
  "status": false,
  "error": {
    "code": "INSUFFICIENT_CREDITS",
    "message": "You're out of credits. Buy a credit pack to keep trying on."
  }
}`}
            />
            <DocTable
              caption="Error codes"
              head={["Code", "Status", "What happened"]}
              rows={[
                [<C key="c">INVALID_API_KEY</C>, "401", "The key is missing, wrong or revoked."],
                [<C key="c">INSUFFICIENT_CREDITS</C>, "402", "The wallet is empty. Buy credits, then try again."],
                [<C key="c">INVALID_FILE_FORMAT</C>, "400", "A photo isn't a readable image. Use JPEG, PNG or WebP."],
                [<C key="c">FILE_SIZE_IS_TOO_LARGE</C>, "400", "A photo is over 5 MB."],
                [
                  <C key="c">GARMENT_REQUIRED</C>,
                  "422",
                  <>
                    Send <C>garment_id</C>, or <C>garment_image</C> with its <C>category</C>, but not both.
                  </>,
                ],
                [
                  <C key="c">VALIDATION_ERROR</C>,
                  "422",
                  <>
                    A field is missing or has a wrong value. The message names it, e.g.{" "}
                    <C>person_image: Field required</C>.
                  </>,
                ],
                [<C key="c">CATALOG_GARMENT_NOT_FOUND</C>, "404", "That garment_id isn't in the catalogue any more."],
                [<C key="c">TRYON_NOT_FOUND</C>, "404", "No try-on with that id on your account."],
                [
                  <C key="c">RATE_LIMITED</C>,
                  "429",
                  <>
                    Over the requests-per-minute limit. Wait the seconds in the <C>Retry-After</C> header.
                  </>,
                ],
                [
                  <C key="c">TOO_MANY_REQUESTS</C>,
                  "429",
                  <>
                    Over the try-ons-per-hour limit. Wait the seconds in <C>Retry-After</C>.
                  </>,
                ],
                [<C key="c">TRYONS_IN_PROGRESS</C>, "429", "Too many try-ons running at once. Wait for one to finish."],
                [<C key="c">NOT_FOUND</C>, "404", "No such address. Check the path."],
                [<C key="c">INTERNAL_SERVER_ERROR</C>, "500", "Something broke on our side. Try again shortly."],
              ]}
            />
            <p>
              No credit is taken when starting a try-on fails with an error: only a try-on that answers <C>202</C> costs
              a credit.
            </p>
          </DocSection>

          <DocSection id="limits" title="Limits">
            <DocTable
              caption="Limits"
              head={["Limit", "Value", "When it's reached"]}
              rows={[
                [
                  "Requests",
                  "120 a minute, per key",
                  <>
                    <C>429 RATE_LIMITED</C> with <C>Retry-After</C>
                  </>,
                ],
                [
                  "Try-ons started",
                  "300 an hour, per key",
                  <>
                    <C>429 TOO_MANY_REQUESTS</C> with <C>Retry-After</C>
                  </>,
                ],
                [
                  "Try-ons running at once",
                  "5 per account",
                  <>
                    <C>429 TRYONS_IN_PROGRESS</C>
                  </>,
                ],
                ["Photo size", "5 MB each", <C key="c">400 FILE_SIZE_IS_TOO_LARGE</C>],
                ["Active keys", "10 per account", "Revoke one to make another"],
              ]}
            />
            <p>
              Checking on a try-on every 2 to 5 seconds stays well inside the request limit. Need more? Contact us with
              your expected volume.
            </p>
          </DocSection>

          <DocSection id="usage" title="Usage">
            <p>
              The{" "}
              <Link href="/dashboard/developers" className="text-accent underline underline-offset-4">
                API keys page
              </Link>{" "}
              shows your requests, errors, try-ons and credits spent per day, per key, and your latest calls. Days are
              counted in Pakistan time, and request logs are kept for 90 days.
            </p>
          </DocSection>
        </div>
      </Container>
    </>
  );
}
