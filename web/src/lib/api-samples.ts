/**
 * Code samples for the developer API, shown on the API keys page. `api` is the API's base
 * address, e.g. "https://senexa.pk/api/v1". Each sample starts a try-on and waits for it.
 * Keep them runnable: they're checked by hand against a real server before changes ship.
 */

export type SampleLanguage = "curl" | "javascript" | "python";

export const sampleLanguages: { id: SampleLanguage; label: string; note: string }[] = [
  { id: "curl", label: "curl", note: "Run in a terminal after setting SENEXA_API_KEY." },
  {
    id: "javascript",
    label: "JavaScript",
    note: "Node.js 18 or newer, no packages needed. Save as tryon.mjs and run: node tryon.mjs",
  },
  { id: "python", label: "Python", note: "Python 3.8 or newer. Install requests first: pip install requests" },
];

export function apiSample(language: SampleLanguage, api: string): string {
  switch (language) {
    case "curl":
      return `# Keep your key out of your code: put it in an environment variable.
export SENEXA_API_KEY="snx_live_..."

# 1. Start a try-on: your customer's photo, a garment photo and its type
#    (kurta, shalwar_kameez or waistcoat). It answers at once with an "id".
curl -X POST ${api}/tryons \\
  -H "Authorization: Bearer $SENEXA_API_KEY" \\
  -F person_image=@customer.jpg \\
  -F garment_image=@kurta.jpg \\
  -F category=kurta

#    Or try on a catalogue garment instead of sending a photo:
#    -F garment_id=<an id from GET ${api}/catalog>

# 2. Check on it every few seconds until "status" is "done" (the picture is
#    at "result_url") or "failed" (your credit comes back).
curl ${api}/tryons/TRYON_ID \\
  -H "Authorization: Bearer $SENEXA_API_KEY"`;

    case "javascript":
      return `// Run with: SENEXA_API_KEY=snx_live_... node tryon.mjs
import { readFile } from "node:fs/promises";

const API = "${api}";
const headers = { Authorization: \`Bearer \${process.env.SENEXA_API_KEY}\` };

async function call(path, options = {}) {
  const response = await fetch(API + path, { ...options, headers });
  const body = await response.json();
  if (!body.status) throw new Error(\`\${body.error.code}: \${body.error.message}\`);
  return body.data;
}

async function image(path) {
  return new Blob([await readFile(path)], { type: "image/jpeg" });
}

// 1. Start a try-on: your customer's photo, a garment photo and its type
//    (kurta, shalwar_kameez or waistcoat).
const form = new FormData();
form.append("person_image", await image("customer.jpg"), "customer.jpg");
form.append("garment_image", await image("kurta.jpg"), "kurta.jpg");
form.append("category", "kurta");
// Or try on a catalogue garment instead of sending a photo:
// form.append("garment_id", "<an id from GET /catalog>");

let tryon = await call("/tryons", { method: "POST", body: form });

// 2. Check on it every 3 seconds until it's finished (usually under a minute).
while (tryon.status === "pending" || tryon.status === "processing") {
  await new Promise((resolve) => setTimeout(resolve, 3000));
  tryon = await call(\`/tryons/\${tryon.id}\`);
}

if (tryon.status === "done") console.log("Your customer in the kurta:", tryon.result_url);
else console.log("It didn't work, and the credit was refunded:", tryon.error);`;

    case "python":
      return `# Run with: SENEXA_API_KEY=snx_live_... python tryon.py
import os
import time

import requests

API = "${api}"
HEADERS = {"Authorization": f"Bearer {os.environ['SENEXA_API_KEY']}"}


def call(method, path, **kwargs):
    response = requests.request(method, API + path, headers=HEADERS, timeout=60, **kwargs)
    body = response.json()
    if not body["status"]:
        raise RuntimeError(f"{body['error']['code']}: {body['error']['message']}")
    return body["data"]


# 1. Start a try-on: your customer's photo, a garment photo and its type
#    (kurta, shalwar_kameez or waistcoat).
with open("customer.jpg", "rb") as person, open("kurta.jpg", "rb") as garment:
    tryon = call(
        "POST",
        "/tryons",
        files={"person_image": person, "garment_image": garment},
        data={"category": "kurta"},
        # Or try on a catalogue garment instead of sending a photo:
        # data={"garment_id": "<an id from GET /catalog>"}, with no garment_image
    )

# 2. Check on it every 3 seconds until it's finished (usually under a minute).
while tryon["status"] in ("pending", "processing"):
    time.sleep(3)
    tryon = call("GET", f"/tryons/{tryon['id']}")

if tryon["status"] == "done":
    print("Your customer in the kurta:", tryon["result_url"])
else:
    print("It didn't work, and the credit was refunded:", tryon["error"])`;
  }
}
