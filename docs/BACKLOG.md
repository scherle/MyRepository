# Party-Pilot – Backlog (für Claude-Code-Übernahme)

> Lebende Liste, sortiert nach Priorität. Quelle: `/app/memory/PRD.md` + User-Dumps Mai 2026.

Legende: 🔴 P0 (Blocker / Bug) · 🟠 P1 (Marketing / Revenue) · 🟣 P2 (Wachstum) · ⚪ P3 (Backlog) · 🐞 Bug · ✅ erledigt

---

## 🐞 Bekannte Bugs / UI-Fixes

- [ ] **iTunes-Suche**: Treffer nach Bekanntheit/Popularität sortieren statt iTunes-Default
- [ ] **Besuchertracking**: IP, User-Agent, Verweildauer, Pfade – für alle öffentlichen Seiten + Admin-Sicht
- [x] **Mobile-Layout** Event-Datum / Voting-Ende überschneiden sich (gefixt 2026-05: `grid-cols-1 sm:grid-cols-2` im Create-Dialog + AdminEventEdit/Event-Daten)

---

## 🟠 P1 – Phase 5: Gruppen-Profile, Event-Tabs, Kalender & Spotify

### Gruppen-Typen & Profile
- [ ] Gruppen-Typ bei Anlage wählen: `privat` vs. `kommerziell` (unterschiedliche Defaults für `public`, Gutschein-Modul, Stripe-Pflicht)
- [ ] **Gruppen-Landingpage** unter `/g/<slug>` mit Header-Bild + Beschreibung
- [ ] **Social-Media-Links** pro Gruppe (Website, Instagram, YouTube, TikTok, Facebook, Spotify)
- [ ] Instagram als Quick-Setting (meistgenutzter Kanal)

### Event-Tabs umstrukturieren (`AdminEventEdit`)
- [ ] Neue Tab-Struktur: **Teilnehmer / Songs / Analytics / Event-Einstellungen**
- [ ] Gruppenmitglieder als reguläre Teilnehmer (sehen alle Events der Gruppe inkl. Entwurf, können bewerten)

### Ranking-Konfiguration
- [ ] Cutoff: bis Platz X gilt als Gewinner
- [ ] Abspiel-Reihenfolge der Gewinner: top-down / bottom-up / frei sortierbar
- [ ] Bar-Modus respektiert die Konfiguration automatisch

### Kalender-Sync
- [ ] ICS-Export pro Event (`/api/public/events/<slug>.ics`)
- [ ] iCal-Subscription pro Gruppe (Live-Feed aller Events)
- [ ] „Zum Kalender hinzufügen"-Button (Apple Calendar / Google / Outlook)

### Spotify-Integration
- [ ] Auto-Generierung einer Spotify-Playlist pro Event
- [ ] Playlist-Link in Event-Profil + Bar-Modus + Voucher-Card
- [ ] Voraussetzung: Spotify-OAuth pro Owner

---

## 🟠 P1 – Monetarisierung

- [ ] **Stripe-Subscription pro Gruppe**: Gutscheinfunktion nur mit Abo, 1 Event kostenlos testen, Abo per Gutscheincode aktivierbar
- [ ] **Apple/Google Wallet** für Voucher-Codes

---

## 🟣 P2 – Wachstum & Use-Cases

### Privatparty-Modus (Geburtstage / Hochzeiten)
- [ ] Gäste fügen selbst Songs hinzu → auto-Spotify-Playlist
- [ ] Magic-Link Status-Update + Browser-Persistierung (RSVP-Update)
- [ ] **Gästelisten** mit personalisierten Fragen (Erwachsene/Kinder, Essensvorlieben)
- [ ] Gästeliste: privat / öffentlich / Direct-Link mit Code
- [ ] **Öffentliche Mitbringliste** (gegen Dopplungen)
- [ ] **Fun Mode**: Dresscode + Magic-Mode-Aufgaben (random verteilt)
- [ ] Marketing-Hook: Geburtstage / Hochzeiten als Landingpage-CTA

### Social Login & Self-Service
- [ ] **SSO via Meta / LinkedIn / Gmail**
- [ ] Jeder Registrierte kann eigene Events anlegen + bisherige Abstimmungen einsehen
- [ ] Events public/private nach Location gruppieren

---

## ⚪ P3 – Langfristig

- [ ] **Mehrsprachigkeit** (DE/EN/ES/IT/FR + meistgesprochene Sprachen)
- [ ] Magic-Mode: nur iTunes-Titel vorschlagen, für die ein Spotify-Link existiert
- [ ] Refactoring: `seed_chart_party.py` löschen (durch `seed.py` ersetzt)
- [ ] Refactoring: localStorage-Keys `chartparty_*` → `partypilot_*` (mit Migrationspfad)
- [ ] Eigenes SVG-Logo statt generischem `Disc3` Lucide-Icon
- [ ] Bulk-Cleanup-Tool fürs Dashboard („Test-Daten löschen" für `TEST_*`-Events)

---

## ✅ Erledigt (Phase 1-4, zur Referenz – nicht doppelt umsetzen)

### Phase 4 – Gruppen & Workflow-Polish
- Gruppen + 3 Rollen (Besitzer / Co-Organisator / Read-only) + Einladungs-Flow + Owner-Bestätigung
- Eigene Gruppen-Eventseite (`/g/<slug>`)
- Events sind an Gruppe gebunden (`group_id`)
- Status-Workflow mit Confirm-Dialogen (Voting beenden / Revisionssicherheit aufheben)
- Inline-Rename Event-Titel
- Bulk-Delete Songs
- Event-Aktionen unter „…"-Kontextmenü (Bearbeiten / Duplizieren / Deaktivieren)
- Auswertung als Tab in `AdminEventEdit`
- Aktive Gäste über Ranking
- Share-Card Lightbox + Download
- Fakten-Approval-Toggle pro Fakt (nur freigegebene im Bar-Modus)
- Bar-Modus Polish: Reveal-Rank-Konfig, Fakten-Navigation, Fakten-Progress-Bar, Regenerate-Button, Hide-Upcoming

### Phase 3 – Smart Features
- Bar-Modus (`StagePage.jsx`) mit Live-Ranking & LLM-Fakten via Emergent LLM Key (Claude Sonnet 4.5)
- Share-Cards (PDF/PNG via ReportLab + Pillow + qrcode)
- Live-Activity Endpoints (Heartbeat, Top3)

### Phase 2 – Magic Event & Polish
- iTunes Quick-Add ohne Dialog-Close
- Demo-Button = „Magic Event anlegen" mit Random-Genre, immer neuer Event
- Gutschein optional pro Event
- Voucher-Titel / -Text editierbar mit Platzhaltern `{threshold}`, `{s}`
- Floating Voucher-Pille als Voucher-Fortschritt oben
- Key Stats pro Event-Card (Bewertungen / Gäste / Gutscheine)
- Events nicht löschbar (`DELETE` → 410 Gone), nur Deaktivieren
- Filter „Aktive" vs. „Nur inaktive"

### Phase 1 – Branding & UX
- Rebrand „Chartparty" → „Party-Pilot" (Frontend, Backend, Seed, Mail-Templates, PDFs, QR-Codes)
- Impressum + Datenschutz (Steffen Scherle)
- E-Mail-Pflicht beim Voucher-Claim
- Voucher-Card mit Screenshot-Hinweis
- Mobile-Optimierung PublicEventPage (Sticky Progress Bar)
- „Sprechbare" Gutscheincodes (Deutsch, keine Duplikate)
- Hover-to-Play für Desktop
- Footer + Brand-Colors (Hot-Pink + Cyan)

### Demo-Setup
- „Beispiele"-Gruppe wird beim Bootstrap angelegt
- Alle `Chartparty/Party-Pilot`-Seed-Events landen darin, sind `active` mit 30 Tagen Voting-Window
- Persönliche Gruppen heißen nach Email-Local-Part des Erstellers, sind privat
- Demo-Admin (`demo@beatballot.app`) ist Co-Organiser der Beispiele-Gruppe

---

## Migrations-Hinweise für Claude Code

1. **Pod-Venv-Quirk** (Emergent-spezifisch): Beim Pod-Recycling verliert `/opt/plugins-venv` manchmal Pakete. Beim Self-Hosting → `pip install -r requirements.txt` reicht.
2. **LocalStorage-Keys** (`bb_token`, `bb_guest_id`, `chartparty_*`) sind bewusst nicht umbenannt – existierende Sessions sollen nicht ausgeloggt werden.
3. **Seed-Logik im Bootstrap** (`server.py`): renamed Legacy-Events von „Chartparty …" zu „Party-Pilot …", aktiviert sie, schiebt Voting-Ende um 30 Tage. Idempotent.
4. **Emergent LLM Key**: in `EMERGENT_LLM_KEY` env. Wenn du auf eigene Anthropic-/OpenAI-Keys umziehst, in `routes/facts.py` die `LlmChat`-Initialisierung anpassen (Library `emergentintegrations`).
5. **SMTP-Konfig** in `.env` (`SMTP_HOST`, `SMTP_PORT`, …). Aktuell: Strato. `RESEND_API_KEY` als Fallback möglich.
6. **Tests** zielen auf den **deployed** Backend via `REACT_APP_BACKEND_URL` – kein In-Process-TestClient.
