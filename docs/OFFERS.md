# Selling Tsero and MeeTab from the portfolio

All sales text, links and the sold state live in `data/offers.mjs`. Edit that file, then run:

```bash
node tools/sync-projects.mjs
```

That refreshes the small offer block on the Home and Projects cards. The pop-up panel and the 3D showroom read the data file directly. Add `--check` to see whether the cards are stale.

## The two offers

- **Tsero: exclusive sale to one buyer.** The name, idea, brand and front-end code are transferred digitally. The vector logo, brand guide and UI kit are prepared at handover. Company setup, backend, payments, couriers, store publishing, trademark registration and support after handover are not included. Changing the name or logo is only a separately priced exception. The panel says that the demo uses placeholder photos and stock illustrations, and that licensed or newly made replacements can be agreed.
- **MeeTab: installation for an office.** Two options: Installation, or Installation + monthly support (optional, per company). Everything is installed on the client's own Google and Render accounts, so hosting and Google fees are paid by the client directly.

No price is published. Every price reads "Price by agreement" / "ფასი შეთანხმებით". Payment is by bank transfer, and scope, price and timing are agreed in writing first. There is no Fiverr link.

## Languages

Each text is written as `{en: '…', ka: '…'}`. The EN / ქარ switch on the card or in the panel changes every offer block and the open panel. The choice is kept in `localStorage` (`portfolio-offer-lang`). Card text is printed in English, and the Georgian text is kept in `data-ka` attributes, so the page does not shift. The inquiry email subject stays in English, and a hidden `language` field tells you which language the visitor used. The Georgian copy is a draft for the owner to review.

## Placeholders (`TODO_EDIT_ME`)

| Field | Where | Until it is replaced |
| --- | --- | --- |
| `delivery` (Tsero, MeeTab) | panel | shows "Agreed per project" / "თანხმდება ინდივიდუალურად" |

Write a delivery time as `{en: '…', ka: '…'}`.

## How it behaves

- The primary button ("Ask about buying Tsero", "Get this for your office") opens the panel. It shows the facts, what you get, ideal for, included and not included, good-to-know notes, price, delivery and payment. It also has an inquiry form, a privacy note and four "What happens next" steps.
- The form posts to the same Formspree endpoint as the Contact page. If sending cannot be confirmed, the panel offers a prefilled `mailto:` link to `OFFER_SETTINGS.contactEmail`.
- "Try a demo" is a same-tab link to `projects.html?view=3d&demo=<slug>`. The showroom opens that project with its demo mode on (the live app on a computer; the still screenshot and a notice on phones and tablets, with no live-app request). On the Projects page itself the click is handled in place. See `showroom/showroom.js` (`openDemo`).
- 3D showroom: when Tsero or MeeTab is focused, a single text link under the artwork button opens the same panel. Escape closes the panel and keeps the project open.
- Sold: set `tsero.status = 'sold'` and run the sync. The card then shows "Sold" with one line, and has no buttons. The showroom link and the panel are no longer offered.
- MeeTab facts (Google Calendar, PostgreSQL, Render, Android tablets, tested with 12 rooms across 3 companies, Georgian UI, admin panel, IT-support feature, uptime monitoring) come from the owner. This repository only contains the sample-data demo, so they cannot be verified here.

## Tests

`python3 tests/offers_browser.py` covers the card blocks, the panel, the language switch, form states (intercepted, so nothing is sent), Try a demo links, the showroom link, phones in portrait and landscape, and keyboard use.

## Parked decisions and follow-ups (to bring up again)

The owner parked these on 2026-12-10 and asked to be reminded.

- The ten decisions in the Claude Doc "Tsero და MeeTab — ხელშეკრულებების გეგმა" (full transfer or exclusive licence, replace or disclose placeholder photos, where the vector logo master is, whether the stork mark is stock, price/currency/advance, tax status, MeeTab licence or code transfer, realistic support response times, data-protection roles). Also what happens to the public `showroom/tsero` demo code after a sale.
- MeeTab prices: the demo costs 32.62 ₾/month on Render (the old PostgreSQL, $6, looks redundant after the migration; check before switching it off). Pricing should follow time and responsibility, not hosting cost; the owner's hourly rate is needed. The 300–400 ₾ per company per month support idea stays off the public site.
- `delivery` times for both offers (`TODO_EDIT_ME`, shown as "Agreed per project").
- Review the Georgian and English offer texts; verify the MeeTab facts (12 rooms, admin panel) and the timeline for an English UI; word the brand-change exception and the Tsero placeholder-photo note.
- A Georgian lawyer must review any contract before signing. Brand guide and UI Kit are made when a real buyer appears (starter structure: Claude Doc "Tsero — ბრენდბუქის საწყისი სტრუქტურა").
