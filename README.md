# Company story from filings

Turns a company's filings (JSON) into a readable story for business owners, CAs and lawyers. The sample company is fictional.

## Features
Overview and indicators, revenue and profit charts, timeline, searchable year table, data-quality checks with severity filters, JSON upload, paste and download, print, copy summary, light and dark themes.

## Architecture
| File | Role |
|---|---|
| `index.html` | Page and embedded sample data |
| `styles.css` | Layout and themes |
| `story.js` | Data rules (no page access) |
| `app.js` | Rendering and interaction |
| `tests/story.test.js` | Tests for the data rules |

## Data workflow
Read JSON → validate each filing → remove exact duplicates → assign financial year (April to March) → convert units to lakhs → pick the latest accounts per year → flag suspect units, loan date order and missing years → draw. The input is not modified. A suspect unit is shown as filed, with the suggested value labelled unverified.

Filing lateness is compared with 30 October only. It is a prompt to check, not a compliance finding.

## Run
Open `index.html` in a browser, or run `python3 -m http.server` and visit http://localhost:8000. Tests: `node --test` (Node 18 or later).

## Deploy
GitHub Pages: push to a public repository, then Settings → Pages → Deploy from a branch → `main`, `/ (root)`.
Vercel: import the repository, choose "Other" as the framework, leave the build command empty.

## Testing checklist
- [ ] Phone (Android, iPhone), tablet and laptop layouts
- [ ] Light and dark themes
- [ ] Bar and pie switch, slice selection
- [ ] Search, severity filters, badge jumps
- [ ] Upload a file, paste JSON, reset, download
- [ ] Empty, invalid and very long input
- [ ] Print / Save as PDF and Copy summary on the live link
