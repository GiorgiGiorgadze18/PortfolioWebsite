# Selling Tsero and MeeTab from the portfolio

All sales text, prices and links live in `data/offers.mjs`. Edit that file, then run:

```bash
node tools/sync-projects.mjs
```

That refreshes the small "Available for your business" block on the Home and Projects cards. The pop-up panel reads the data file directly. Add `--check` to see whether the cards are stale.

## Placeholders (`TODO_EDIT_ME`)

| Field | Where | Until it is replaced |
| --- | --- | --- |
| `priceFrom` (Tsero, MeeTab) | card block | shows "Pricing on request" |
| `packages[].from` (3 per product) | panel | shows "Pricing on request" |
| `delivery` (Tsero, MeeTab) | panel | shows "Agreed per project" |
| `fiverrUrl` (Tsero, MeeTab) | panel | the Fiverr link is hidden |
| `OFFER_SETTINGS.contactEmail` | email fallback | uses the email printed in the page footer |

Enter prices as text, for example `'$490'`. The card then reads "From $490".

## How it behaves

- "Get this for your business" opens the panel with packages, what is included, delivery time and an inquiry form.
- The form posts to the same Formspree endpoint as the Contact page. If sending cannot be confirmed, the panel offers a prefilled `mailto:` link.
- "Request a demo": MeeTab opens the sample-data demo (`showroom/meetab-demo.html`) in a new tab on a computer. On phones and tablets, and for Tsero, it opens the panel with the subject "Demo request: <project>", so a fresh mobile visit never loads a live app.
- The trust strip uses facts already true of each project. MeeTab's facts (Google Calendar, PostgreSQL, Render, Android tablet deployment, IT-support feature, Georgian UI) come from the owner's brief; this repository only contains the sample-data demo, so they cannot be verified here.

## Tests

`python3 tests/offers_browser.py` covers the card blocks, panel, form states (intercepted, nothing is sent), demo routing, phones and keyboard.
