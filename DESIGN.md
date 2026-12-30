---
name: Hot Dog's El Gustito
description: The cart's own orange flyer come alive, a Sonoran hot dog cart in Hermosillo.
colors:
  ground-base: "#f88f21"
  ground-glow: "#fdbb45"
  ground-amber: "#fbb03a"
  ground-orange: "#f6961f"
  ground-tangerine: "#f2851a"
  ground-burnt: "#e2700f"
  ground-toast: "#c25a12"
  pattern-dog-fill: "#f3871f"
  pattern-dog-line: "#b8470b"
  chile-brown: "#4a1003"
  cream: "#fff3dc"
  cream-deep: "#ffe4b5"
  print-paper: "#fffaf0"
  mustard: "#ffc928"
  sausage-red: "#d8401f"
  sausage-red-text: "#c3300f"
  whatsapp-green: "#1d8a4a"
  status-open: "#1d8a3e"
  status-closed: "#b23a1c"
typography:
  display:
    fontFamily: "Lobster, 'Brush Script MT', cursive"
    fontSize: "clamp(4.3rem, 9vw, 6rem)"
    fontWeight: 400
    lineHeight: 0.92
  display-lead:
    fontFamily: "Lobster, 'Brush Script MT', cursive"
    fontSize: "clamp(2.5rem, 5vw, 3.9rem)"
    fontWeight: 400
    lineHeight: 0.92
  headline-shout:
    fontFamily: "Anton, Oswald, sans-serif"
    fontSize: "clamp(2.35rem, 6.6vw, 5.6rem)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "0.005em"
  headline-banner:
    fontFamily: "Anton, Oswald, sans-serif"
    fontSize: "clamp(2.2rem, 5vw, 3.9rem)"
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: "0.01em"
  title:
    fontFamily: "Anton, Oswald, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "0.02em"
  price:
    fontFamily: "Anton, Oswald, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    letterSpacing: "0.02em"
    fontFeature: "'tnum' 1"
  nav-label:
    fontFamily: "Anton, Oswald, sans-serif"
    fontSize: "1.3rem"
    fontWeight: 400
    letterSpacing: "0.03em"
  body:
    fontFamily: "'Baloo 2', 'Trebuchet MS', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.5
  body-lead:
    fontFamily: "'Baloo 2', 'Trebuchet MS', sans-serif"
    fontSize: "clamp(1.0625rem, 1.5vw, 1.3rem)"
    fontWeight: 700
    lineHeight: 1.3
  label:
    fontFamily: "'Baloo 2', 'Trebuchet MS', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 800
    lineHeight: 1.1
  caption-script:
    fontFamily: "Lobster, 'Brush Script MT', cursive"
    fontSize: "clamp(1.05rem, 1.3vw, 1.3rem)"
    fontWeight: 400
    lineHeight: 1.3
rounded:
  photo: "2px"
  print: "4px"
  map: "6px"
  option: "16px"
  card: "22px"
  ticket: "28px"
  slate: "34px"
  footer: "40px"
  pill: "999px"
spacing:
  chip-gap: "8px"
  control-gap: "10px"
  action-gap: "14px"
  stack: "22px"
  gutter: "clamp(16px, 3vw, 40px)"
  section: "clamp(88px, 11vw, 160px)"
components:
  button-primary:
    backgroundColor: "{colors.chile-brown}"
    textColor: "{colors.cream}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "12px 24px"
    height: "52px"
  button-cream:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.chile-brown}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "12px 24px"
    height: "52px"
  button-mustard:
    backgroundColor: "{colors.mustard}"
    textColor: "{colors.chile-brown}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 18px"
    height: "44px"
  status-pill:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.chile-brown}"
    rounded: "{rounded.pill}"
    padding: "8px 16px 8px 12px"
  tab:
    textColor: "{colors.cream}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
  tab-selected:
    backgroundColor: "{colors.mustard}"
    textColor: "{colors.chile-brown}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
  quantity-option:
    textColor: "{colors.chile-brown}"
    typography: "{typography.price}"
    rounded: "{rounded.option}"
    padding: "0 14px"
    height: "56px"
  quantity-option-checked:
    backgroundColor: "{colors.chile-brown}"
    textColor: "{colors.mustard}"
    rounded: "{rounded.option}"
  quote-ticket:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.chile-brown}"
    rounded: "{rounded.ticket}"
    padding: "clamp(22px, 3.4vw, 40px)"
  menu-slate:
    backgroundColor: "{colors.chile-brown}"
    textColor: "{colors.cream}"
    rounded: "{rounded.slate}"
    padding: "clamp(64px, 7vw, 92px) clamp(20px, 5vw, 64px) clamp(32px, 5vw, 60px)"
  location-card:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.chile-brown}"
    rounded: "{rounded.card}"
    padding: "18px 20px"
  location-card-active:
    backgroundColor: "{colors.chile-brown}"
    textColor: "{colors.cream}"
    rounded: "{rounded.card}"
  photo-print:
    backgroundColor: "{colors.print-paper}"
    rounded: "{rounded.print}"
    padding: "9px 9px 0"
    width: "clamp(186px, 19vw, 270px)"
  price-sticker:
    backgroundColor: "{colors.mustard}"
    textColor: "{colors.chile-brown}"
    size: "132px"
  sticky-bar:
    backgroundColor: "{colors.chile-brown}"
    textColor: "{colors.cream}"
    rounded: "{rounded.pill}"
    padding: "6px 8px 6px 6px"
  mobile-dock:
    backgroundColor: "{colors.chile-brown}"
    textColor: "{colors.cream}"
    rounded: "24px"
    padding: "6px"
---

# Design System: Hot Dog's El Gustito

## Overview

**Creative North Star: "The Flyer Come Alive"**

The site is the cart's own Instagram poster turned into a page. The client's flyers (a toasted-orange field with a yellow glow, outlined hot dogs printed tone-on-tone, the round brown badge at the top, and "Date un Gustito!" set in cream script with a brown outline and extrusion) are the source material, and the build reuses them directly. Every surface sits on that one living ground. Content is laid on it as physical things: brush-stroke banners, white-bordered photo prints, scalloped price stickers, a brown chalk-slate menu, a cream ticket for the quote. Nothing is a generic card on a white page.

The feel is warm, loud, and hand-set. Objects are tilted a few degrees as if stuck on by hand. Brown is the only ink. Motion never stops: the ground drifts diagonally, the photo strip slides, the logo floats and its burst strokes pulse. The bouncy moments are kept for a few things that should feel like a gift: stickers, bites, the logo, and the slogan. Controls answer quickly and calmly. Density is generous and the layout is centred, like a poster, not set in columns like a dashboard.

The user rejected two looks outright: the food-template hero (photo left, headline, button, card grid) and a minimal editorial page. The site extends the brand's existing flyers. It never replaces them.

**Key Characteristics:**
- One fixed, full-viewport ground: radial toasted-orange vignette, paper grain, outlined-dog pattern drifting diagonally forever.
- Chile brown (`chile-brown`) as the only ink for text, strokes, outlines, extrusions and dark surfaces.
- Three type voices: Lobster lettering, Anton condensed caps, Baloo 2 body.
- Drawn materials, all inline SVG/CSS: brush banners, scalloped stickers, burst strokes, a 2px round-cap icon sprite.
- Objects tilted by hand (about 1 to 3deg; stickers 7 to 10deg); body text and inputs stay level.
- Springy pops for delight objects only; ease-out for every control.

## Colors

A warm, single-temperature palette taken from the client's posters: an orange field, brown ink, cream and mustard for highlights, sausage red used sparingly, and green used for one thing only.

### Primary
- **Toasted Poster Orange** (`ground-base`): the page's base colour, `theme-color`, and the cover that wipes across the map when a location changes. The visible ground is the radial vignette below, painted over this base.
- **The Ground Vignette** (`ground-glow` → `ground-amber` → `ground-orange` → `ground-tangerine` → `ground-burnt` → `ground-toast`, at 0 / 16 / 38 / 56 / 78 / 100%): `radial-gradient(130% 95% at 50% 30%, …)`, a yellow glow behind the logo and slogan that toasts toward the corners, matching the poster's printed vignette. It is fixed behind everything (`position: fixed; z-index: -1`).
- **Outlined Dog** (`pattern-dog-fill` with `pattern-dog-line` strokes, 3.6px, tile at 50% opacity): the tone-on-tone hot dog drawn over the ground in a 400px pattern tile, five dogs per tile rotated -16 to -24deg, with fractal-noise paper grain at 32% opacity.

### Secondary
- **Chile Brown** (`chile-brown`): the ink. Body text, nav labels, lettering strokes and extrusions, button and slate surfaces, the footer, the sticky bar, the dock, focus rings, selection, caret, scrollbar thumb. It is never replaced by black or grey.
- **Mustard** (`mustard`): the highlight on brown. Prices on the slate, the selected tab, the active location pin, the sticky bar's "Pedir" button, the dock's order cell, footer headings, the price sticker's fill, sparkles. On orange it appears only as a brush banner.

### Tertiary
- **Sausage Red** (`sausage-red`): icon colour on cream (occasion chips, location pins). Graphics only.
- **Sausage Red, text weight** (`sausage-red-text`): the deeper red used when red is text: "buenos dogos!" in the events shout and "¡Aparta tu fecha!". It exists because base red on cream gives 4.09:1, while this value gives 5.09:1.
- **WhatsApp Green** (`whatsapp-green`): the round icon disc of the framed WhatsApp number block, with a white glyph. Used once.

### Neutral
- **Cream** (`cream`): lettering fill (slogan, shouts, phone number), light buttons, the status pill, the quote ticket, location cards, occasion chips, and text on brown.
- **Cream Deep** (`cream-deep`): secondary text on brown (notes, sub-labels, footer fine print). On brown, cream-tinted borders and dashed rules use it at 22 to 40% alpha.
- **Print Paper** (`print-paper`): the white border of photo prints and the map frame.
- **Status dot** (`status-open` / `status-closed`): the live dot in the status pill. Green with a pulsing ring when open, red and still when closed.

### Named Rules
**The Brown Ink Rule.** Every stroke, outline, extrusion, shadow tint and line of text on the orange ground is chile brown, or a `rgb(60 12 2 / α)` / `rgb(74 16 3 / α)` tint of it. No black, no grey, no neutral shadow.

**The One Green Rule.** WhatsApp green appears exactly once, on the framed number's icon disc. Every other button that opens WhatsApp stays brown, cream or mustard. The open-status dot is the only other green, and it is semantic.

**The Red Has Two Weights Rule.** Red used as text takes `sausage-red-text`. Base `sausage-red` is for icons and graphics only.

## Typography

**Display Font:** Lobster (with 'Brush Script MT', cursive)
**Headline/Label Font:** Anton (with Oswald, sans-serif)
**Body Font:** Baloo 2, weights 500 to 800 (with 'Trebuchet MS', sans-serif)

**Character:** Lobster is the poster's slogan lettering. Anton is the loud condensed caps of a street flyer. Baloo 2's rounded, heavy forms keep the body friendly and readable on a phone at night.

### Hierarchy
- **Display** (Lobster 400, `clamp(4.3rem, 9vw, 6rem)`, 0.92): "Gustito!", the slogan's second line, rotated -5deg. Its lead "¡Date un" (`display-lead`) is smaller and pushed 0.55em left. Cream fill with a 0.075em brown stroke (`paint-order: stroke fill`) and a six-step stacked brown extrusion down to 0.14em, plus a soft brown cast shadow. Flanked by two mustard four-point sparkles, as on the poster.
- **Headline, shout** (Anton 400, uppercase, `clamp(2.35rem, 6.6vw, 5.6rem)`, 0.98): the events headline "¡Tu evento necesita unos buenos dogos!". Cream with a 0.06em brown stroke and a two-step extrusion. Its second line sits on a cream brush in brown, with red emphasis. The phone number uses the same treatment at `clamp(3rem, 8vw, 5.6rem)`.
- **Headline, banner** (Anton 400, uppercase, `clamp(2.2rem, 5vw, 3.9rem)`, 1.08): section titles ("Menú", "¿Dónde nos encuentras?", "Servicio a domicilio") set on a brown brush in cream, or on a mustard brush in brown.
- **Title** (Anton 400, uppercase, 1.5 to 1.75rem, letter-spacing 0.02 to 0.03em): location names, ticket legends ("¿Cuántos dogos?"), menu sub-heads, package names, footer headings (1.4rem, mustard).
- **Price** (Anton 400, 1.5rem, tabular figures): menu prices in mustard on brown. Sticker totals scale up to `clamp(2.9rem, 4.4vw, 3.7rem)`.
- **Nav label** (Anton 400, uppercase, 1.3rem, 0.03em): header links, with a brush underline that wipes in on hover.
- **Body** (Baloo 2 500, 1.0625rem, 1.5): running copy. Lead lines (`body-lead`) are weight 700, capped at 34 to 44ch/rem.
- **Label** (Baloo 2 800, 1.0625rem, 1.1): buttons, tabs, switch, chips.
- **Caption, script** (Lobster 400, `clamp(1.05rem, 1.3vw, 1.3rem)`, 1.3): handwritten captions under photo prints ("Chile dogo · $85"), and the values strip on the events page (Sabor, Calidad…).

### Named Rules
**The Three Voices Rule.** Lobster is for lettering: the slogan, captions, and the values strip. Anton is for shouting: headlines, prices, names, nav, all in caps. Baloo 2 is for talking. Lobster never sets UI labels or paragraphs, and Anton is never set in lowercase.

**The Extrusion Rule.** Cream display type placed directly on the orange ground gets a brown stroke and a stacked brown extrusion. Type on a brush, a sticker, a cream surface or brown never gets one.

## Layout

The page is a centred poster, not a column grid. The hero fills `100svh`: a three-column header (nav, logo, nav) with the round logo at `clamp(128px, 23vh, 212px)`, then the slogan, one line saying what and where, and the actions row (status pill, "Pedir por WhatsApp", "Ver el menú"). The tilted photo strip takes the remaining height (`minmax(300px, 1fr)`) and bleeds past both edges at `-12vw`.

Content containers cap at 1180px (menu slate, location grid, footer) or 1120px (quote, includes panel). Side gutters are `gutter` and vertical section padding is `section`. Two-column splits are uneven (1.55fr/1fr for the menu list and photo, 1.35fr/1fr for the ticket and total, 280–390px/1fr for locations and map), and everything else centres.

Breakpoints: at **1020px** every two-column split stacks and the footer becomes two columns. At **760px** the header navs hide and the logo shrinks to `clamp(124px, 19vh, 160px)`. The cream "Ver el menú" button drops out of the hero, actions stack, the sticky bar is replaced by the bottom dock (and the body gains 86px of bottom padding), the menu list goes single-column, and the values strip becomes a 2×2 grid.

The sticky bar (desktop) appears once the hero body scrolls above the fold. The dock (mobile) is hidden while the loader runs and slides up once the hero is ready. Both respect safe-area insets.

## Elevation & Depth

Depth is physical: pieces lie on the ground and cast warm, brown-tinted soft shadows. There is no flat-UI layering and no neutral grey shadow. Two soft shadow tokens cover nearly everything. Hover lifts a piece by deepening its shadow while it rises. The only zero-blur offsets in the system are lettering extrusions (stacked `text-shadow` on display type, or `drop-shadow(0 .08em 0 brown)` on a cream lettering brush), because the poster's lettering is extruded.

### Shadow Vocabulary
- **Object** (`box-shadow: 0 18px 36px -14px rgb(60 12 2 / .55), 0 3px 8px rgb(60 12 2 / .22)`): photo prints, map frame, ticket, includes panel, WhatsApp block, sticky bar, dock.
- **Small object** (`box-shadow: 0 8px 16px -6px rgb(60 12 2 / .45), 0 2px 4px rgb(60 12 2 / .2)`): buttons, status pill, location cards, occasion chips.
- **Slate** (`box-shadow: 0 34px 60px -26px rgb(60 12 2 / .65), 0 4px 12px rgb(60 12 2 / .25)`): the brown menu slate only.
- **Cut-out drop** (`filter: drop-shadow(0 12–16px 18–20px rgb(74 16 3 / .35))`): the logo, the quote total sticker, and transparent cut-outs.

### Named Rules
**The Pinned Object Rule.** Anything placed on the ground is an object with a soft brown shadow. Zero-blur offset shadows belong to lettering only. Never put one under a box, card or button.

## Shapes

Three silhouettes recur, all drawn in code. The first is the **brush stroke**: an irregular SVG path in brown, mustard or cream, stretched to fit (`preserveAspectRatio='none'`). It is used for section banners, the events intro, the values strip, the "¡Aparta tu fecha!" call, and the nav underline. The second is the **scalloped sticker**: a 20-lobe mustard rosette with a 3px brown edge and a dashed inner ring, used for the menu's "desde $50" and the event total. The third is the **round badge**: the logo itself, with three brown burst strokes (7px, round caps) on each side.

Interactive pieces are full pills (`pill`). Contained surfaces are soft rounded slabs (22 to 40px). Photo prints and the map frame are nearly square-cornered paper (2 to 6px) with a white border and a thicker bottom margin for the caption. Translucent cream tape strips (110×30px, 78% alpha) pin the map frame and the bordered menu photo. Brown surfaces carry a dashed cream inner border inset 12px (slate) or dashed cream dividers (ticket, includes panel, footer, values strip).

Icons are a hand-drawn sprite: 24px viewBox, a single 2px stroke, round caps and joins, `currentColor`. They cover the WhatsApp mark, pin, clock, Instagram, arrow, route, cake, mortarboard, party popper, people, hall, warning, calendar, hot dog, scooter, flame, and sparkle.

### Named Rules
**The Hand-Set Tilt Rule.** Objects are stuck on by hand: prints alternate -2.5 and 2deg, chips alternate ±1.5deg, the map is 1.2deg, the status pill -2deg, stickers -7 to -10deg, and the slogan -5deg. Paragraphs, lists, inputs and the menu slate stay level.

## Components

### Buttons
Chunky, warm pills that jump a little when touched.
- **Shape:** full pill (`pill`), minimum height 52px; large variant 64px with 16px 34px padding at 1.25rem.
- **Primary:** brown with cream label, 2px-stroke icon at 1.4em, small object shadow.
- **Cream / Mustard:** the same pill reversed for secondary actions ("Ver el menú", "Cómo llegar") and for the order button on brown surfaces.
- **Hover / Active:** rises 3px and tilts -1deg with a deeper shadow (0.22s ease-out). On press it scales to 0.97 and sinks 1px (0.08s). Focus is the global 3px brown ring at a 4px offset, mustard on brown surfaces.
- **"¡Aparta tu fecha!":** not a pill. Red Anton caps on a cream brush with a brown lettering extrusion. It lifts and tilts -1.5deg on hover.

### Status pill
A cream pill rotated -2deg: a live dot, the Anton caps state ("Abierto ahora" / "Cerrado"), and a Baloo detail line ("Abre hoy a las 7 p.m."). It is announced politely to assistive tech.

### Menu slate, tabs and the solo/con papas switch
- **Slate:** a chile-brown slab (`slate` radius) with a dashed cream inner border. Its mustard-brush "Menú" banner straddles the top edge.
- **Tabs:** outlined cream pills (2px border at 40% alpha). The selected tab fills mustard with brown text. Hover lifts 2px.
- **Switch:** a two-segment pill on translucent cream. A cream thumb slides 0.45s ease-out and the pressed label turns brown. Switching flips each price on its X axis in sequence (130ms out, 260ms pop back, 22ms stagger), and the sticker pops.
- **Price list:** Baloo item names, dotted cream leaders, mustard Anton prices in tabular figures. Changing tabs drops the photo out (200ms) and pops the new one in (520ms ease-pop). Rows rise in with a 35ms stagger.

### Quote ticket and total sticker
- **Ticket:** a cream slab (`ticket` radius) with Anton legends and dashed brown dividers between fieldsets.
- **Quantity radios:** 56px Anton tiles with a 2.5px brown border and `option` radius. When checked they turn brown with mustard numerals, rotate -3deg and scale to 1.05. The native input is visually hidden over the tile, and its focus ring draws on the tile.
- **Package radios:** full-width rows (name, contents, price). When checked they turn brown with cream text and a mustard price.
- **Total sticker:** a large scalloped sticker (`clamp(230px, 24vw, 290px)`, -7deg) with a 560ms ease-out count-up. It pops when the selection changes.

### Order sheet ("Tu pedido")
- **Add button:** a 34px mustard disc with a drawn plus, inside a 44px target, at the end of each menu row. A red counter (`sausage-red-text`, 2px brown ring) sits on its corner and pops 360ms when it changes. The same counter rides on "Pedir", which then reads "Ver pedido".
- **Sheet:** an order pad slip in print paper with a zigzag torn edge, a brown-brush "Tu pedido" banner (-1.5deg) and dashed brown dividers between lines. It rises from the bottom on phones and lands centered (520px) on desktop, over a brown veil.
- **Lines:** category in small brown, item name in Baloo 800, Anton price and a cream-deep stepper with 44px buttons. Fries and sauces are outlined pills that fill brown with mustard text when chosen.
- **Footer:** always in view, with the Anton total and one brown "Mandar por WhatsApp" button. If the location is closed, a mustard brush note says when it opens.

### Review napkins ("Ya se dieron un Gustito")
- **Napkin:** print paper (5px radius) with an embossed dotted edge along the top and bottom. Only the paper tilts (between -1.4 and 1.1deg); the text stays level. Each one keeps its own height.
- **Text:** the customer's words in Baloo 600, or 1.5rem Baloo 800 when they fit in 70 characters. A squiggle of mustard separates them from the name in Lobster.
- **Stars:** drawn outlines in chile brown, filled with mustard. They appear only on Google reviews.
- **Layout:** centered rows of up to three on desktop. On phones, three or more slide sideways with the next one peeking in.

### Share card (WhatsApp, Facebook)
- **What it is:** 1200 × 630 JPEG drawn from the logo (`packages/shared/src/compartir.ts`). The panel makes it in the browser when the logo changes; the seed makes the first one.
- **Composition:** the logo at 510px, centered so it survives a square crop, over a full-bleed chile-brown brush band on the orange ground. One hot dog on each side with a cream sticker outline; outlined dogs above and below the band.
- **No text:** the logo already carries the name, and the title and description sit next to the card.

### Location selector and map frame
- **Location cards:** cream buttons (`card` radius) with a red pin, an Anton name, a bold address and hours. The pressed card turns brown, and its pin turns mustard with a springy bounce.
- **Map frame:** the Google Maps embed in a print-paper frame (12px border, `map` radius), tilted 1.2deg and taped twice. Changing location wipes an orange cover with the logo across the frame (1s ease-io) while the iframe swaps.

### Navigation
- **Header:** Anton caps links on either side of the logo, with a brown brush underline that scales in from the left on hover or focus.
- **Sticky bar (desktop):** a brown pill holding the small logo, cream links with a mustard brush underline, and a mustard "Pedir". It slides down from above (0.5s ease-out).
- **Mobile dock:** a fixed four-cell brown bar (24px radius) with icon-over-label cells. "Pedir" is the mustard cell.

### Photo strip (signature)
White-bordered prints (`photo-print`, 4:5 crop, Lobster caption) in an endless strip tilted -4deg that bleeds off both edges. It slides linearly over 75s and pauses on hover or focus. Prints alternate tilt and vertical offset. A hovered print straightens, rises 14px and scales to 1.04.

### Photo fan (alternative to the strip)
The same prints in a 3D coverflow (`perspective: 1300px`) that runs edge to edge. The centre print faces front at 1.06 scale. Side prints turn 36deg, sink 160px (plus 24px for each further step) and darken with a 14% brown veil. Their spacing is measured from the screen: the first neighbour slightly overlaps the centre, and the rest spread so that the fourth or fifth print leaves past the edge, where it wraps around unseen. Print width follows the stage: 17% of the width on desktop and 52% on phones, kept between 186 and 320px and capped so a print fits the stage height. With few photos the spacing is capped and the last prints fade instead. It never stops. One print passes the centre every 3s, slowing almost to a halt at the centre and speeding up between prints. Hovering with a mouse slows it to 30%. Tapping a side print brings it to the front in 750ms, and a 40px swipe moves one print. Under reduced motion it holds still and taps jump without travel.

### Carousel setting and the "En tira / En abanico" switch
The owner chooses in the admin panel: strip only, fan only, or both. With both, a brown pill switch sits under the stage (mustard for the active option, drawn icons, rotated -1.5deg), and the owner also chooses which one visitors see first. A visitor's choice lasts for their session only, so the next visit opens on the owner's default again. The prototype reads `Gustito.CARRUSEL` and accepts `?carrusel=tira|abanico|ambos&inicio=tira|abanico`.

### Bite loader (signature)
Shown once per session (and on `?carga`), skippable by tap, any key, or the "Saltar" pill. A safety timeout clears it at 7s. Sequence: three blurred mustard and orange blobs drift on a #f99a2a field. The logo pops in (0.7s ease-pop) and a drawn hot dog rises (450ms). Four bites follow at 160 / 300 / 300 / 300ms (the last waits for page load, up to 1.4s). Each bite masks a scalloped tooth-edge with a brown rim, wobbles the dog (280ms), nudges the logo (260ms) and throws bun crumbs. The text goes from "Preparando tu dogo…" to "¡Ahí te va!". Then the loader logo flies in an arc to the hero logo's exact position (760ms ease-io, -10deg at mid-flight) and the hero entrance begins 380ms in.

### Framed WhatsApp number
A brown slab (28px radius, -1.5deg) holding the single green icon disc, a Baloo invitation, and the number in mustard Anton. Hover lifts 4px and counter-tilts to 1deg.

## Do's and Don'ts

### Do:
- **Do** place every surface on the fixed ground vignette with the drifting outlined-dog tile (52s linear diagonal loop, 400px tile); let the pattern span the full viewport.
- **Do** use chile brown for all ink, strokes and shadow tints; use mustard for prices and selected states on brown.
- **Do** set cream display type on the ground with a brown stroke and stacked extrusion, as on the poster.
- **Do** build section titles as Anton caps on a drawn brush banner (brown with cream text, or mustard with brown text).
- **Do** tilt objects by hand (about 1 to 3deg, stickers 7 to 10deg) and keep reading text level.
- **Do** keep springy `ease-pop` (`cubic-bezier(.34, 1.56, .64, 1)`) for stickers, bites, the logo, the slogan and pop-in chips; use `ease-out` (`cubic-bezier(.22, 1, .36, 1)`) for controls, slides and reveals.
- **Do** freeze all motion under `prefers-reduced-motion`: skip the loader, stop the drift, untilt the photo strip into a horizontal scroller, show every reveal immediately, swap prices instantly.
- **Do** draw icons as 2px round-cap strokes in `currentColor` from the shared sprite.
- **Do** keep browser surfaces on-brand: `theme-color` toasted orange, brown scrollbar thumb on an orange track, brown/mustard selection, brown caret and accent, `color-scheme: light`.

### Don't:
- **Don't** use the food-template hero (photo left, headline, button, card grid) or a minimal editorial layout; the user rejected both.
- **Don't** put content on a flat white or neutral page, or in grey-bordered cards.
- **Don't** use black, grey or neutral shadows anywhere.
- **Don't** use WhatsApp green for buttons; it appears once, on the framed number's disc.
- **Don't** set red text in base `sausage-red`; use `sausage-red-text`.
- **Don't** put zero-blur offset shadows under boxes, cards or buttons; they belong to lettering only.
- **Don't** use Lobster for UI labels or paragraphs, or set Anton in lowercase.
- **Don't** use emoji or icon-font glyphs; every icon comes from the drawn sprite.
- **Don't** redraw or restyle the logo; it is animated as-is.
