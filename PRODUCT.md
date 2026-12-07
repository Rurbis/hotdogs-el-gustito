# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro + GSAP + Lenis with React islands, all on Cloudflare (Workers, D1, R2); admin protected by Cloudflare Access. Decided and recorded in SPEC.md (D2–D4). Visual proposals are prototyped as static HTML in `design/`.

## Users

- **Hungry locals in Hermosillo**, mostly on their phone at night, who want to know whether the cart is open right now, where it is, what it costs, and how to order (WhatsApp, delivery or pickup).
- **People planning a party** (birthdays, graduations, gatherings, events) who want the cart to come to them and need the package prices for 60 to 200 dogs.
- **The owner** (the user's friend), who updates photos and videos himself from a mobile admin panel without touching code.

## Product Purpose

Promote Hot Dog's El Gustito, a Sonoran hot dog cart in Hermosillo, Sonora: show the menu and prices, the two locations and their hours, photos and videos, and the event packages, and turn visits into WhatsApp orders and event bookings. It is a gift from the user to his friend and also a public GitHub portfolio piece. Success: people find the hours and location fast, order or book through WhatsApp, and the owner keeps the photos current on his own.

## Positioning

The site is the cart's own voice online: the same orange flyers, logo and "¡Date un Gustito!" slogan customers already know from Instagram, now with the live open/closed status, the full menu, the event quote and the map in one place.

## Operating Context

- Locations: San Javier (P.º de La Vid 687, Col. San Javier) and Los Viñedos (Blvd. Solidaridad 431, outside Zapatería Berlín).
- Hours: Sunday to Thursday 7 to 11 p.m.; Friday and Saturday 7 p.m. to midnight (Los Viñedos hours to be confirmed). Time zone America/Hermosillo.
- Orders and event bookings happen on WhatsApp: 662 173 1333.
- Instagram: @hotdogselgustito_.

## Capabilities and Constraints

- Open-now status, event quote builder, WhatsApp order (delivery in a limited area, or pickup), reviews.
- Map of the locations: Google Maps embed (free, no API key) where choosing a location moves the map to its pin. Confirmed by the user.
- Loading screen with a hot dog eaten bite by bite: shown on the first visit of a session only, about 2 seconds, skippable with a tap. Confirmed by the user.
- Hosting must stay at $0/month on the free tier; an optional paid domain is offered separately.
- Content (photos, videos, menu) lives in D1/R2, never in git; real business photos stay out of the public repo.
- Undecided: Los Viñedos hours, delivery zone, whether the cart still goes to Parque Infantil and Pueblo Dorado.

## Brand Commitments

- Name: Hot Dog's El Gustito. Slogan: "¡Date un Gustito!".
- Logo: the round brown badge with the hot dog, "HOT-DOG'S" and "EL GUSTITO". It is animated as-is (the user chose not to redraw it); a sharper original file is to be requested from the owner.
- Binding direction from the user: the site follows the brand's own flyers and posts: the warm yellow-orange background, the background with outlined hot dogs used in its menus and posts, the logo centred at the top, and lively animations that are not annoying.
- Voice: warm, playful, Sonoran Spanish ("dogos", "winies", "¡Aparta tu fecha!").

## Evidence on Hand

- Menu, prices and event packages from the Instagram highlights: `docs/contenido-actual.md` (to be confirmed with the owner).
- Provisional photos from Instagram and the user's flyer references in `design/_ref/` (gitignored). Professional photos from a photographer friend are pending.
- Google rating seen on Maps: 4.7 with 10 reviews. No written testimonials are on hand; none may be invented.

## Product Principles

1. Open, where and how much come first: a hungry visitor should get them in seconds.
2. Every path ends in WhatsApp: order, delivery, pickup or event quote.
3. The brand already exists: extend its flyers and logo, never replace them with a generic look.
4. The owner can run it alone: anything that changes often is editable from the panel.
5. Free to host, light on a phone over mobile data.

## Accessibility & Inclusion

WCAG AA contrast on text; every animation has a `prefers-reduced-motion` fallback; the loader can be skipped and never blocks content for long.
