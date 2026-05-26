# Party-Pilot – Vision & Product Overview

> **TL;DR** – Party-Pilot is a real-time song-voting app for live events (bars, parties, weddings, festivals). Guests rate the night's tracks with stars, the venue sees a live-updating ranking on a "stage" screen, and engaged guests get a drink-voucher in return. Built mobile-first, branded boldly, German-speaking by default.

## Long-term Vision

Party-Pilot wants to be **the** companion app for any live music situation where the audience and the host share a soundtrack:

1. **Bar / Club operators** use it to keep guests engaged longer (drink-voucher loop) and to gather signal on which tracks actually move the crowd.
2. **Private hosts** (weddings, birthdays, house parties) use it to crowd-source the playlist without losing curatorial control, including auto-generated Spotify playlists.
3. **Venues / promoters** organise multiple recurring events under a single brand-able group with their own public landing page, social-media links, and (later) a Stripe subscription.
4. **Guests** get a single mobile flow: open link → rate songs → claim drink → share with friends. No account, no app store, no friction.

The product is intentionally niche but vertical: not "another playlist app", not "Kahoot for music" – a **purpose-built rating-to-reward loop with a stage display**.

## Personas

| Persona              | Goal                                                                                 | Touchpoint                                                |
| -------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| Steffen (Veranstalter)| "I want my bar to feel curated by the crowd and reduce manual playlist work."         | `/admin`, Bar-Modus on a TV, Spotify playlist export      |
| Karla (DJ)           | "Show me which songs people actually vote 5★ in real time."                          | Bar-Modus (`/admin/events/:id/stage`), Auswertung-Tab     |
| Lukas (Gast)         | "Scan, vote, get my free drink, share with friends."                                  | Public event page (`/e/<slug>`), Voucher-Card             |
| Hochzeitsplanerin    | "Let the wedding guests pre-vote on songs and RSVP."                                 | Phase-5: Guest-List + Spotify auto-playlist               |
| Marketing-Person     | "Generate Instagram/Story assets for upcoming events in one click."                   | Share-Card downloads                                      |

## Core Loops

```
┌────────────────────────────────────────────────────────────────┐
│  RATING LOOP (guest, anonymous)                                │
│                                                                │
│  Public link  →  rate songs  →  reach threshold (X songs)      │
│        ↑                                                │      │
│        └─────── share/screenshot ←── voucher code (KEKS-42)    │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│  STAGE LOOP (host)                                             │
│                                                                │
│  Songs added (iTunes search / Magic Event)                      │
│        ↓                                                       │
│  Voting activates  →  live ranking updates  →  Bar-Modus       │
│  shows now-playing + facts about song + crowd ratings          │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│  GROUP LOOP (organisation)                                     │
│                                                                │
│  Owner creates group → invites co-organisers → groups host     │
│  multiple events → public group page lists upcoming nights     │
└────────────────────────────────────────────────────────────────┘
```

## Why people stay

- **Bold, distinctive brand**: hot-pink + cyan neon, Outfit/Manrope typography, deliberately not generic SaaS.
- **Zero-friction guest UX**: no app, no signup, just a link + LocalStorage-based guest-id.
- **Spoken-word codes** (KATZE-42, KEKS-85) instead of GUIDs – sharable verbally at the bar.
- **Bar-Modus** is the moat: it's a public display piece that doubles as marketing for the bar.

## What's deliberately NOT in scope

- A music player (we link to iTunes previews and later Spotify, we don't host audio)
- Generic event ticketing (no seat selection, no paid event tickets)
- DJ controller features (we ship rankings, not crossfaders)

## Strategic Bets

1. **Spotify playlists** as auto-export → makes Party-Pilot useful to anyone with a Spotify account, even outside bars.
2. **Group landing pages** → bars get a brandable mini-site for free, lowering churn.
3. **Stripe subscription per group** → monetisation without per-event fees, friction-free for hosts.
4. **Wedding/Geburtstag use case** (Phase 6+) → drives organic word-of-mouth growth via emotional milestones.
