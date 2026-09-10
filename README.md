# Bureau Obscura · Creative Analysis Division

A creative production benchmarking workspace. Compare image and video models from one brief, assess outputs against brand standards, and review quality alongside production cost.

## Workflow

1. Define a brand standard, required visual rules, and up to four approved reference images.
2. Select fal or documented Higgsfield endpoints. Configure the required inputs for each model.
3. Review the generation estimate and submit a benchmark with repeated samples.
4. Request a GPT assessment of completed assets. The judge receives the brief, rubric, references, and candidate without its model identity or cost.
5. Record separate human approvals, revisions, or rejections.
6. Compare the quality floor, cost per completed asset, cost per human-approved asset, and review labor. Export a Markdown report or JSON audit record.

The initial sample uses stock photography and fictional scores. It is not evidence of provider performance, savings, or campaign results.

## Implementation

- React and TypeScript interface with a Cloudflare Worker API.
- D1 stores versioned standards, frozen runs, provider jobs, judge attempts, and human decisions.
- R2 stores uploaded reference images and image candidates imported for assessment.
- fal's catalog and the published Higgsfield OpenAPI document supply endpoint schemas. Available models depend on the provider's catalog, supported media category, and required inputs.
- App-owned OpenAI Responses requests produce structured rubric assessments. The server validates referenced rules and evidence before accepting results.
- Quality calculations are deterministic; GPT does not choose model prices or calculate the cost recommendation.
- Uncertain submission responses are retained for reconciliation and are never automatically resubmitted.

## Run locally

Use Node 22.13 or newer; development was checked with Node 24.

```sh
npm ci
npm run build
```

Apply each migration once to a fresh local database, in filename order:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_sad_adam_destine.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_swift_invaders.sql
npm run dev
```

The preview opens on localhost:5173. Use the sign-in link to enable the local test identity. This simulates sign-in; it does not test production OAuth.

Enter provider keys in **Connections**. Keys live in the current tab's memory, pass through the application server to the matching provider, and clear on refresh. They are excluded from database records and exports. Generation and GPT assessment are separate paid actions.

Hosted identity depends on the Sites dispatcher. Deploying elsewhere requires a trusted authentication layer; do not accept identity headers directly from untrusted clients. Sites owns production D1/R2 resources declared in `.openai/hosting.json`. The public source omits the private deployment ID. Connect this checkout to your own hosting project when deploying.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

The tests cover rubric normalization, hard gates, failed and cancelled attempt costs, human overrides, incomplete cohorts, cost recommendations, schema handling, URL restrictions, aspect ratios, judge evidence validation, and export disclosures.

No paid generation or live GPT assessment has been run as part of the initial implementation. Real provider integration validation requires connected accounts and a deliberately submitted test benchmark.

## Current limits

- Dispatch runs while the benchmark tab is open. Submitted provider work continues after the tab closes; reconnect keys to resume polling and pending submissions.
- A run compares up to 50 selected models with up to five repeats, subject to a 99-attempt batch limit. Models requiring unsupported or missing inputs are blocked during cost review.
- fal unit prices are estimates and may omit model-specific resolution or option surcharges. Higgsfield estimates are requested for the supplied inputs. The budget is a planning limit, not a provider-enforced spending cap.
- Billing reconciliation uses fal request records when the key has billing access. Unreconciled and unknown costs remain distinguishable from actual charges.
- GPT video assessments use five sampled frames. They do not assess motion, audio, flicker, or full-video continuity. Human video review is required for those qualities.
- Image uploads and candidates imported for assessment are limited to 3 MB each. Video URLs remain provider-hosted and may expire. Browser frame sampling requires provider CORS support.
- A single brief cannot establish a general model ranking. Validate across representative briefs and compare GPT judgments with independent human decisions before claiming production savings or quality improvements.

## Project structure

| Location | Responsibility |
| --- | --- |
| `app/page.tsx` | Workspace and run controls |
| `components/frame/` | Standards, model catalog, results, review, and economics |
| `app/api/frame/` | Authenticated workspace API |
| `lib/frame/catalog.ts` | Provider discovery, input schemas, and quotes |
| `lib/frame/pipeline.ts` | Submission, polling, cancellation, grading, and reconciliation |
| `lib/frame/evaluation.ts` | Judge protocol and structured output validation |
| `lib/frame/economics.ts` | Scores, eligibility, attempt costs, and recommendations |
| `db/` and `drizzle/` | Persistence schema and migrations |
| `tests/` | Benchmark logic checks |

## Sources and assets

Provider contracts: [fal platform APIs](https://fal.ai/docs/platform-apis/v1/models), [fal queue](https://fal.ai/docs/documentation/model-apis/inference/queue), [Higgsfield OpenAPI](https://docs.higgsfield.ai/docs/openapi.json), [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs).

The demo references [Unsplash photograph one](https://unsplash.com/photos/three-perfume-bottles-on-a-light-surface-AZG8nx5QB-4), [photograph two](https://unsplash.com/photos/a-bottle-of-perfume-sitting-on-top-of-a-pile-of-rocks-hvDd-UCT24c), and [photograph three](https://unsplash.com/fr/photos/un-flacon-de-parfum-pose-sur-une-table-en-bois-_3bshyDNdGY). These photographs are not model outputs.

Bureau Obscura names and artwork remain the owner's brand assets. Font license notices for IBM Plex Mono and EB Garamond are included with the files in `public/bureau/fonts/`. Third-party dependencies retain their respective licenses.
