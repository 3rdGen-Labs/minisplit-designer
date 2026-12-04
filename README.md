# Mini-Split Designer

Plan ductless HVAC systems using Mitsubishi Electric model numbers and put together a bill of materials in your browser. The catalog covers US-market M & S-Series, P-Series, MXZ, and single-phase Smart Multi equipment. Choose outdoor and indoor units, lay out your system, enter piping and room details, and review compatibility, controls, accessories, and estimated quantities.

**[Open Mini-Split Designer →](https://designer.3rdgen.io)**

![Mini-Split Designer showing a ductless system layout, equipment properties, and bill of materials](docs/images/mini-split-designer.png)

Built for the community. Use and customize the original project work, replace or remove the branding, and integrate the designer into your own website. No payment, donation, credit, or link back is required. Original work is licensed under [MIT-0](LICENSE); see [license scope](LICENSE_SCOPE.md) for the materials covered.

**V1 community reference tool.** See [release notes and limitations](RELEASE_STATUS.md) before deploying or redistributing.

Mitsubishi Electric equipment names and model numbers are used solely to identify the referenced equipment. All trademarks belong to their respective owners. This is an independent planning and estimating tool, not affiliated with, endorsed by, or sponsored by Mitsubishi Electric, Mitsubishi Electric Trane HVAC US, or their affiliates. Verify designs against current manufacturer documentation with a qualified HVAC professional before quoting, ordering, or installing. A passing result is not manufacturer approval.

## Reference data snapshot

**Snapshot recorded: October 15, 2026.** The bundled US-market reference data reports METUS catalog database version **5.14.0.15**. This is a fixed reference snapshot; the app does not automatically receive manufacturer catalog or rule updates. Check current manufacturer submittals and installation manuals before relying on a selection.

## Design locations (weather)

Pick a state and city under **Properties → Capacity at design conditions** and the designer fills in that location's heating and cooling design temperatures and elevation, then shows each system's corrected capacity there. Heating is entered as a normal (dry bulb) temperature plus humidity; the app calculates the outdoor wet bulb that heat pump capacity is rated on.

The locations are 1,834 US airports in all 50 states (plus Puerto Rico and the US Virgin Islands). Their design days are computed by this project from NOAA's public-domain hourly weather records (ISD-Lite, 2011–2024): the 99% heating and 1% cooling dry bulbs over all hours, with the mean coincident wet bulb. They are not copied from ASHRAE tables, and because recent winters are milder, heating values often run 1–3 °F warmer than older published figures. Enter your own temperatures when a jurisdiction or Manual J calculation specifies them. `pnpm weather` (in `app/`) downloads the records and rebuilds `src/data/design-locations.json` (`--state CA,OR` limits it to some states). The table loads only when the capacity section opens, so it doesn't slow the first page load.

The MCP `evaluate_design` tool also takes "City, ST" for a city with no station of its own: it uses the nearest station within 75 miles (great-circle distance from the Census place centroid in `src/data/us-places.json`, built by `node scripts/build-us-places.mjs` from the public-domain Census Gazetteer) and names that station in `designConditions.locationMatch`.

## Run it locally

Use Node.js 24 LTS and pnpm 12 (this checkout was checked with Node 24.21.0 and pnpm 12.11.2). Clone the repository and start the app:

```sh
git clone https://github.com/3rdGen-Labs/minisplit-designer.git
cd minisplit-designer/app
pnpm install --frozen-lockfile
pnpm dev
```

Open <http://localhost:3000>. No account, API key, paid service, or Mitsubishi installation is needed for the web app. Equipment data is included; no separate database setup is required.

```sh
pnpm test       # engine and importer checks
pnpm lint       # code checks (current checkout has warnings)
pnpm build     # production build
pnpm start     # run the built server
```

The production build downloads Geist fonts from Google. Allow outbound access during the build or change `src/app/layout.tsx` to use local/system fonts.

## How the pieces work

| Component | Location | Purpose |
| --- | --- | --- |
| Designer | `app/src/components/Designer.tsx` | Equipment selection, layout, properties, issues, BOM, CSV and PDF export, and branding |
| Workspace and walkthrough | `app/src/components/DesignSplit.tsx`, `GuidedTutorial.tsx` | Resizable panels and guided introduction |
| Shared types | `app/src/lib/design.ts` | Input design and evaluation output contracts |
| Catalog adapter | `app/src/lib/catalog.ts` | Reads generated JSON and normalizes model records |
| Rules engine | `app/src/lib/engine/` | Compatibility, piping, controls, accessories, charge, A2L checks, capacity estimates, and BOM |
| Evaluation API | `POST /api/evaluate` | Calls the same server-side engine used by the app |
| Submittal PDF | `POST /api/pdf`, `GET /api/pdf?d=`, `app/src/lib/pdf/` | Branded PDF with the business logo, unit artwork and a piping diagram per system (equipment, checks, piping, charge, capacity, electrical, BOM); nothing is stored. Artwork PNGs are made from `app/public/units` by `design/pdf-assets.py` |
| Project import | `POST /api/import-dsb`, `app/src/lib/dsb-import.ts` | Reads an uploaded Access-format DSB project using `mdb-reader` |
| Equipment data | `app/src/data/*.json` | Bundled equipment data used by the engine; see the release notes for its status |
| Site configuration | `app/src/lib/site.ts` | Name, logos, business card, footer credits, and path helper |
| Unit artwork | `app/public/units/` | Equipment-style illustrations; most are generated by `design/blender/units.py` |

The server builds the initial equipment palette. Browser edits go to the evaluation API, which returns issues, available choices, pipe sizes, capacity estimates, and the BOM. The UI displays those results and supports copying or exporting the BOM.

Projects and preferences are stored in browser `localStorage`, not a project database. Design details are still sent to the server for evaluation. DSB imports upload the entire selected file to the host for parsing; the route does not explicitly save it to disk, but hosting logs and infrastructure have their own policies. Avoid uploading customer information to a host you do not trust. Clearing browser storage loses saved work; projects do not synchronize between devices.

To keep a project or move it to another device, use **Project actions → Save project file**. It downloads the project as JSON (`*.msd.json`, format `mini-split-designer.project`, see `app/src/lib/project-file.ts`); **Open project file** loads it back. The file stays on your computer.

Current scope: US-market Mitsubishi M & S single-zone, P-Series, MXZ, and single-phase residential Smart Multi. Three-phase Smart Multi, VRF / City Multi, load calculations, sensible capacity, and several advanced configurations are outside the modeled scope. DSB import still needs validation against representative real project files. Inspect the response's `unchecked` list as well as its issues.

## Replace or remove the branding

Edit **`app/src/lib/site.ts`** and restart the dev server or rebuild your deployment:

- Change `name` and `owner` to your app and operator names.
- Set `header.enabled` to `false` to remove the top-left logo and its divider. Otherwise change its name, URL, and logo path.
- Set `business.enabled` to `false` to remove the bottom-right business card. Otherwise replace its name, description, URL, link label, and logo.
- `business.pdfLogo` is the logo in the black PDF header, drawn in white. Use a path-only SVG (no transforms) or a PNG; leave it `""` to use `business.logo`. With `business.enabled` off, the PDF uses the header logo, or `name` in text.
- Set both `credits.enabled` and `credits.secondaryEnabled` to `false` to remove the optional footer credits, or replace their text and links.

Put your logo files in `app/public/brand/` and use paths such as `/brand/your-logo.svg`. Logo paths in this configuration are local public assets; do not enter a full remote image URL. The code adds any configured site prefix automatically. Header and business logo sizes are styled in `app/src/app/globals.css` (`.labs-logo` and `.company-logo`).

Replace the install icons in `app/public/icons/` and the favicon in `app/src/app/favicon.ico` if you want your own browser/install identity. App metadata and the web manifest use `site.name`. Keep an accurate independent-tool and verification notice for your deployment; the About dialog takes the operator name from `site.owner`.

You can remove our logos from your copy. Project and business names are not a grant to imply endorsement or impersonate their owners. Third-party package license notices still apply even though our original-work license does not require attribution.

## Put it on your own website

Deploy `app/` as a Next.js application on a Node.js host or a compatible hosting platform. On Vercel, set the repository's **Root Directory to `app`**. The API routes require a server runtime, so a static-only export or GitHub Pages will not run this app by itself.

For a subdomain, deploy normally and point a domain such as `designer.example.com` at the host.

For a path such as `example.com/designer`, set this variable **when building**:

```sh
cd app
NEXT_PUBLIC_BASE_PATH=/designer pnpm build
NEXT_PUBLIC_BASE_PATH=/designer pnpm start
```

Use no trailing slash. For local development use `NEXT_PUBLIC_BASE_PATH=/designer pnpm dev`. Visit `/designer`. Change the value to another path if you prefer; omit it for the domain root. Next.js fixes `basePath` at build time, so changing the deployment setting requires a rebuild. See the [Next.js basePath documentation](https://nextjs.org/docs/app/api-reference/config/next-config-js/basePath).

Configure your existing site's reverse proxy to forward `/designer` and everything below `/designer/` to this app **with that prefix preserved**, including its API and `_next` asset requests. An ordinary link to the designer works without changing your main site's framework. An iframe is another option if your site's framing policy allows it; test its sizing and browser storage behavior on your host.

### Embed it in another web app

A web app that keeps its own records (for example, a job database) can embed the designer and store the project itself. Add the app's origin to `site.embed.allowedOrigins` in `app/src/lib/site.ts`, or set `NEXT_PUBLIC_EMBED_ORIGINS` to a comma-separated list of origins at build time, then load the designer in an iframe:

```html
<iframe src="https://designer.example.com/?embed=1&host=https://app.example.com"></iframe>
```

For an allowed `host`, the designer talks to the parent page with `postMessage` (types in `app/src/lib/embed.ts`):

| Direction | Message | When |
| --- | --- | --- |
| designer → host | `{ source: "mini-split-designer", type: "ready" }` | The designer has loaded and waits for a project. |
| host → designer | `{ type: "load", project }` | Opens `project` (a project file or `{ name, systems, settings }`). |
| designer → host | `{ source: "mini-split-designer", type: "change", project, summary }` | After edits (debounced). `summary` lists each system's outdoor and indoor models and its check status. |

Messages are sent only to that origin and accepted only from the parent window at that origin. In this mode the designer does not read or overwrite the browser's saved project, and **New project** is hidden. For a submittal on record, the host's server can POST `{ job, address, systems }` to `/api/pdf` and store the PDF it returns. Any other page can still frame the designer; it then runs as the normal standalone app.

For several tools on the same origin, note that `zonespec.*` localStorage keys are shared across paths. Rename those keys consistently in `Designer.tsx`, `DesignSplit.tsx`, and `GuidedTutorial.tsx` if each copy needs separate saved projects.

The APIs currently have no application authentication or rate limiting, and evaluation input validation is minimal. Before exposing a fork to untrusted traffic, add input validation, request/body limits and resource limits at the application or hosting layer. Set a platform upload limit as well as the import route's 20 MB file limit.

## API and MCP integrations

The current checkout provides an HTTP evaluation API. A minimal request that returns an incomplete design is:

```sh
curl http://localhost:3000/api/evaluate \
  -H 'Content-Type: application/json' \
  --data '{"id":"example","name":"Example","system":"MandS","idus":[],"branchBoxes":[]}'
```

Use the `SystemDesign` and `Evaluation` types in `app/src/lib/design.ts` for full requests and responses. Numeric equipment IDs come from the deployed catalog; do not assume IDs carry across dataset replacements. Include `/designer` in the request URL when hosting under that prefix. There is no public catalog-list HTTP endpoint in this checkout.

### Connect it to Claude, ChatGPT or another AI client (MCP)

The app includes a public, read-only [MCP](https://modelcontextprotocol.io) server at `/api/mcp`. Point an MCP client at it and ask things like "will an MXZ-3D24NL run two 9k wall units on 30 and 45 ft lines, and how much refrigerant do I add?"

Server URL: **`https://designer.3rdgen.io/api/mcp`** (no key or sign-in).

- **Claude** (claude.ai or desktop): Settings → Connectors → Add custom connector → paste the URL.
- **Claude Code:** `claude mcp add --scope user --transport http minisplit-designer https://designer.3rdgen.io/api/mcp` (`--scope user` makes it available in every project; start a new session afterwards)
- **ChatGPT:** add it as a custom connector/app (developer mode) with the URL and no authentication.
- **Anything else:** any client that supports Streamable HTTP.

Try asking:

> Will an MXZ-3D24NL run two 9k wall units on 30 and 45 ft lines, 8 ft above the condenser? How much refrigerant do I add?

The AI looks up the units, runs the same checks as the designer and answers with pass/fail, line sets, the additional charge and the BOM. It asks for line lengths, heights and room sizes instead of guessing them.

Ask for a PDF and it returns a link to a submittal PDF for one or more systems. Nothing is saved: the link carries the job, so anyone with it can read it.

Tools: `list_outdoor_units`, `list_indoor_units`, `evaluate_design` and `export_design_pdf`. See the [MCP guide](docs/MCP.md) for details and self-hosting.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Do not contribute decompiled source, extracted manufacturer databases, installers, manufacturer artwork, credentials, or customer project files. Document the source and redistribution rights of new data and assets. Preserve dependency notices and explain substantive calculation changes with verifiable sources.
