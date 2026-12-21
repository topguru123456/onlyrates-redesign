# OnlyRates — homepage redesign concept

A redesign concept for the [OnlyRates](https://onlyrates.minimumeffort.ai/) mortgage site: a premium, 3D-led homepage built to guide visitors toward requesting a quote.

## The idea

- **The keyhole is the brand.** The keyhole "O" from the logo opens the site, anchors the three "zero" promises (zero contact details, zero credit pulls, zero obligation), and marks every privacy note.
- **The house is the chart.** A 3D model home fills with blue up to the share the visitor owns. It responds to the path they choose (buy, refinance, home equity) and to the numbers they enter.
- **The hero is the quote flow.** Choosing a path turns the first screen into four short steps. The last step opens the live OnlyRates estimate form with the scenario prefilled.

The logo, colours, copy, licensing links and disclosures are carried over from the existing site.

## Run it locally

No build step and no dependencies to install. Serve the folder over HTTP (ES modules do not load from `file://`):

```sh
python3 -m http.server 8765
```

Then open <http://localhost:8765>. Add `?nointro` to the URL to skip the opening reveal.

## Deploy

It is a static site. Point any static host (GitHub Pages, Vercel, Netlify, Cloudflare Pages) at the repository root.

## Structure

| Path | What it is |
| --- | --- |
| `index.html` | Page markup and content |
| `assets/css/styles.css` | All styling, including responsive rules |
| `assets/js/main.js` | Quote flow, rates strip, page interactions |
| `assets/js/scene.js` | The 3D model home (three.js, built from primitives) |
| `assets/vendor/` | three.js r160, vendored |
| `assets/img/` | Logo, icons and recognition badges from the existing site |

## Notes

- Market indexes in the rates strip are a snapshot dated December 18, 2026, not a live feed.
- The monthly figure shown beside the model is a planning illustration at those indexes, not a quote. Figures on the sample estimate card are examples.
- The page respects `prefers-reduced-motion` and falls back to a static mark where WebGL is unavailable.
