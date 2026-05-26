# PRD – Party-Pilot (Song-Voting für Live-Events)

## Original Problem Statement
Öffentliche Seite: man soll pro Event (Live-Veranstaltung in einer Bar = Party) X Lieder mit Sternen von 1–5 bewerten können. Der Gast kann jedes Lied auch anteasern (30-Sek-Vorschau). Jedes Event hat Datum, Veranstaltungsort und Titel. Am Ende kann der Gast seine E-Mail-Adresse eingeben, um einen Getränkegutschein zu erhalten.
Admin-Seite: Events anlegen, Magic-Link Login, pro Event Titel + Musikrichtung, unlimited Songs mit kostenfreier Vorschau, Veranstaltungsdatum, Voting-Endzeit. Während und nach der Abstimmung Auswertung mit Ranking, Anzahl Bewertungen, Durchschnittsbewertung pro Song.

## Anbieter (Impressum)
- Steffen Scherle, Klenzestraße 18, 80469 München
- chartparty@scherle.de (Legacy) / party-pilot@scherle.de · +49 171 2229796
- Privatperson, nicht-gewerblich (keine USt-ID)
- Hosting Emergent Cloud · E-Mail Strato SMTP · iTunes Search API

## Architecture
- **Backend**: FastAPI (Python 3.11), Motor/MongoDB, PyJWT, Strato SMTP, reportlab
- **Frontend**: React 18, React Router 6, Tailwind, Shadcn-UI, dnd-kit, lucide-react, qrcode.react
- **DB**: MongoDB Collections – `events`, `songs`, `ratings`, `vouchers`, `magic_links`, `admin_users`

## Rebrand "Chartparty" (2026-05)
Komplette Umstellung von "Chart-Party" auf "Chartparty" in Frontend, Backend, E-Mail-Templates, PDF-Exports.

## Implemented (kumulativ)

### Phase 4 (2026-05) – Gruppen, Rollen & Workflow-Polish
- **Backend-Refactoring**: `server.py` von 2.296 Zeilen auf 117 Zeilen geschrumpft. Logik aufgeteilt in `core.py`, `models.py`, `seed.py` und `routes/{auth,events,groups,public,analytics,live,facts,share}.py`. 51/52 Tests grün.
- **Gruppen-Verwaltung** (`/admin/groups`): Liste, Neue Gruppe, Switcher in `AdminShell` (ersetzt Header-Group-Indicator). Persönliche Gruppe wird beim ersten Login automatisch angelegt.
- **Rollen**: `owner` / `co_organizer` / `readonly`. Owner kann Mitglieder einladen, Rollen ändern, entfernen.
- **Einladungs-Flow**: Mit E-Mail → direkter Beitritt (`status=active`), ohne E-Mail → Share-Link → `/admin/invite/:token` → Beitritt als `pending`, Owner muss bestätigen.
- **Status-Workflow UI**: 3-Stufen-Pipeline (Entwurf → Aktiv → Beendet) mit Bestätigungs-Dialogen für „Voting beenden" und „Revisionssicherheit aufheben". `revisionssicher`-Indicator (Lock/Unlock) zeigt den Frozen-Status.
- **Inline-Rename**: Stift-Button neben Event-Titel öffnet Eingabefeld (Enter speichert, ESC bricht ab) → `PUT /admin/events/:id`.
- **Auswertung als Tab**: KPIs, Aktive Gäste (jetzt ÜBER Ranking), Ranking, Gutscheine, Bar-Modus-Fakten – alles in `AdminEventEdit` neben „Songs" und „Event-Daten" (`/admin/events/:id/analytics` bleibt als Standalone-Route bestehen).
- **Bulk-Delete Songs**: Checkbox-Auswahl + „Auswahl löschen" mit Bestätigungs-Dialog (nur bei `frozen=false`), automatisches Re-Pack der Sortierung im Backend.
- **Share-Card Lightbox**: Klick auf Format zeigt PNG-Vorschau in einem Overlay mit Download-Button.
- **Fakten-Approval**: Pro Song ausklappbare Fakten-Liste in der Auswertung – jeder Fakt hat einen Approval-Toggle, Stage zeigt nur freigegebene; Regenerate-Button ruft `/admin/songs/:id/facts/regenerate`.
- **Bar-Modus-Aufwertung** (`StagePage.jsx`): Reveal-Rank konfigurierbar (prev/next), Fakten-Navigation, Fakten-Progress-Bar prominent, Regenerate-Button, „Kommende Titel ausblenden"-Toggle (in localStorage gemerkt). Artist größer als Titel.

### Phase 3 (2026-05) – Smart Features
- **Auto-Save-Pille** (1) beim Bewerten, kurz sichtbar links unten („Gespeichert")
- **Top-3 Live-Block** (2) über der Songliste, alle 12 s aktualisiert (FOMO-Effekt)
- **Voting-Countdown** (3) im Hero, sobald < 60 min verbleiben (Sek-genau)
- **Smart Email-Prefill** (4): zukünftige Vouchers im selben Browser kommen mit pre-filled E-Mail
- **Share-Button** (5) auf der Voucher-Card mit Web-Share-API + Clipboard-Fallback (WhatsApp, IG, Mail)
- **„Dein Geschmack heute Abend"-Statement** (6) auf der Voucher-Card, basierend auf Anzahl 5-Sterne / 4-Sterne-Stimmen
- **Bar-Modus** (7) unter `/admin/events/{id}/stage`: Riesenanzeige des aktuellen #1-Songs, **LLM-generierte 10 Fakten via Anthropic Claude Sonnet 4.5** (alle 30 s rotierend mit „X / 10"-Indikator und Progress-Bars). Cache pro Song in `db.song_facts`.
- **Share-Card-Downloads** (8): A4-Plakat (PNG), IG-Story 9:16, IG-Post 1:1, Banner 1.91:1 – serverseitig gerendert via Pillow inkl. QR-Code, Branding-Glow, Text in Chartparty-Optik
- **Magic-Refresh** (9): Vor dem Anlegen erscheint Dialog mit Genre + Location-Vorschlag, „Neu würfeln"-Button bis es passt
- **Live-Aktivität** (10): `db.heartbeats` mit TTL-Index (10 min), Public sieht nur den anonymen Live-Count („3 live"), Admin sieht im Auswertungs-Tab die Liste aller aktiven Gäste mit Bewertungs-Count und letztem Heartbeat

### Phase 2 (2026-05) – Polish & Voting-Status
- **Voting-Status auf Deutsch**: `Entwurf` (draft) / `Aktiv` (active) / `Beendet` (closed). Status-Switcher im Admin-Edit. Status-Badge in Event-Cards.
- **Revisionssicherheit**: Sobald ein Event einmal `Aktiv` war (`frozen=true`), ist die Songliste dauerhaft eingefroren. Backend gibt 409 bei Änderungsversuchen, Frontend deaktiviert Drag, Add, Delete und zeigt Hinweis.
- **Public-Filter**: Events im `Entwurf` werden auf der Landing-Page nicht angezeigt; auf der Event-Seite Hinweis „Voting startet bald"; bei `Beendet` „Voting beendet".
- **Gutschein optional + editierbar**: Toggle pro Event, Titel + Text mit Platzhaltern (`{threshold}`, `{s}`), bei deaktiviertem Gutschein verschwinden Progress-Box, CTA und Floating-Pill komplett.
- **iTunes Quick-Add**: Live-Suche mit Debounce, max. 5 populärste Treffer, Plus-Icon-Button pro Treffer, Suche bleibt offen, hinzugefügte Treffer werden grün mit Check-Icon markiert.
- **Event duplizieren**: Kopiert das Event als `Entwurf` mit allen Songs, frischem Slug, frozen=false.
- **Key-Stats pro Event-Card**: Bewertungen, einzigartige Gäste, Gutscheine (Live-Aggregation aus `ratings` + `vouchers`).
- **Floating Voucher Pill** auf der Public-Page: erscheint sobald die obere Progress-Box außerhalb des Viewports ist; passt Inhalt an Status an (X/Y → "Jetzt freischalten" → "Code XYZ-99"); klickbar zum Springen.

### Phase 1 (2026-05) – Quick Visual Wins

### Auth
- Magic-Link Login (Strato SMTP, 15 min gültig)
- Demo-Login (passwort-geschützt: `sGW4%D§4a87`)
- JWT-Sessions (14 Tage)
- Super-Admin Verwaltung

### Events (Admin)
- Anlegen, editieren, **deaktivieren/reaktivieren** (kein Löschen mehr → DELETE → 410 Gone)
- Filter: „Aktive Events" / „Nur inaktive" (`/admin/events?inactive_only=true`)
- Drag & Drop Reihenfolge der Songs
- iTunes-Suche + Manuelles Hinzufügen
- Konfigurierbarer Voucher-Threshold pro Event
- **„Magic Event anlegen"**: Pro Klick wird ein NEUES Event mit zufälligem Genre + 30 thematisch passenden iTunes-Songs angelegt. Bestehende Events werden nie überschrieben.
- Soft-Delete revisionssicher: einmal angelegte Events bleiben erhalten

### Voting (Public)
- 1–5-Sterne-Rating, ein Rating pro Gast/Song (LocalStorage-Guest-ID)
- Hover-to-Play (Desktop) + Klick-Play (Mobile)
- Voucher-Fortschritt direkt über der Song-Liste
- Mobile-optimierte Song-Cards (kleinere Cover, kompakte Sterne, ohne seitlichen Rahmen)
- Mobile-optimierter Hero (Datum + Voting-Ende stapeln untereinander)

### Drink-Gutschein
- Sprechbare Codes (deutsche Wörter + Zahl, z. B. `KEKS-85`)
- E-Mail-Pflicht beim Freischalten (kein Bestätigungsdialog → direkt Voucher)
- Voucher-Card mit Event-Titel, Ort, Datum, QR-Code, Gutschein-Code, Screenshot-Hinweis
- Mobile Voucher-Card füllt Viewport optimal

### Auswertung
- Live-Ranking (15s-Reload), KPI (Total Ratings, Unique Guests, Vouchers)
- PDF-Export Charts + Gutscheine (reportlab, mit Checkboxen)
- Voucher-Tabelle mit Code + E-Mail + Datum

### Rechtsseiten
- `/impressum` (TMG/DDG, MStV)
- `/datenschutz` (DSGVO, TTDSG, mit Strato/Apple/Emergent als Auftragsverarbeiter)
- Footer mit Impressum, Datenschutz, Admin-Login (statt Header-Button)

---

## ROADMAP

### 🟡 Phase 2 – Gutschein- & Voting-Polish ✅ ERLEDIGT (2026-05)
Alle Phase-2-Items abgeschlossen, getestet und live.

### 🟠 Phase 3 – Magic / KI-Features (nächste)
- [ ] Magic-Mode: Admin gibt Motto + Anzahl Songs ein → LLM (Emergent Universal Key) schlägt passende Songs vor; iTunes-Lookup für Preview-URL
- [ ] Besucher-Tracking (IP, User-Agent, Verweildauer, Pfade) für alle Seiten

### 🟣 Phase 5 – Gruppen-Profile, Event-Tabs, Kalender & Spotify (NEXT BACKLOG, 2026-05)

**Gruppen-Profil & Typen**
- [ ] Gruppen-Typ wählbar bei der Anlage: `privat` oder `kommerziell` mit unterschiedlichen Default-Einstellungen
      - `privat`: standardmäßig `public=false`, kein Gutschein-Modul, keine Stripe-Pflicht
      - `kommerziell`: standardmäßig `public=true`, Gutschein-Modul an, Stripe-Subscription verpflichtend (sobald implementiert)
- [ ] **Gruppen-Landingpage** unter `/g/<slug>` mit eigenem Header-Bild, Beschreibung, kommenden Events
- [ ] **Social-Media-Links** pro Gruppe (Website, Instagram, YouTube, TikTok, Facebook, Spotify-Künstler/Veranstalter-Profil etc.) – als Icon-Reihe in Gruppen-Landingpage + Event-Seite
- [ ] **Instagram-Direktlink** als Quick-Setting (vermutlich meistgenutzter Kanal)

**Event-Bereich aufteilen (Tabs in `AdminEventEdit`)**
- [ ] `Teilnehmer` – Liste aller Mitglieder/Gäste, die das Event in der Gruppen-App sehen, RSVPs (sobald Gästelisten kommen), Live-Aktivität
- [ ] `Songs` – Songliste (bestehend, Drag & Drop, Bulk-Delete, iTunes-Suche)
- [ ] `Analytics` – Auswertung (bestehend, KPIs, Ranking, Gutscheine, Fakten, Aktive Gäste)
- [ ] `Event-Einstellungen` – Stammdaten, Voucher-Toggle, Status-Workflow, Bar-Modus-Optionen
- Aktuell sind nur `Songs / Auswertung / Event-Daten` vorhanden – hier den `Teilnehmer`-Tab ergänzen und die anderen umbenennen.

**Gruppenmitglieder als Teilnehmer**
- [ ] Mitglieder einer Gruppe sehen automatisch ALLE Events der Gruppe (auch noch im Entwurf?), können wie reguläre Gäste teilnehmen / bewerten.
- [ ] Klare Unterscheidung in der UI zwischen „Gruppenmitglied (Backstage)" und „normaler Gast" (Magic-Link / öffentlich).

**Ranking-Konfiguration**
- [ ] Pro Event einstellbar: **Cutoff** des Rankings (bis Platz X gilt als Gewinner)
- [ ] Pro Event einstellbar: **Abspiel-Reihenfolge** der Gewinner (von oben nach unten, von unten nach oben, frei sortierbar)
- [ ] Bar-Modus respektiert beide Einstellungen automatisch

**Kalender-Sync**
- [ ] **ICS-Export** pro Event (`/api/public/events/<slug>.ics`) → Gäste können Event in eigenen Kalender importieren
- [ ] **iCal-Subscription** pro Gruppe → Mitglieder abonnieren alle Events der Gruppe als Live-Feed
- [ ] „Zum Kalender hinzufügen"-Button auf Event-Seite (Apple Calendar / Google / Outlook)

**Spotify-Integration**
- [ ] **Spotify-Playlist Auto-Generierung** pro Event (alle Songs des Events → erstellte Playlist im Spotify-Account des Owners)
- [ ] **Playlist-Link** wird im Event-Profil + Bar-Modus + Voucher-Card prominent angezeigt
- [ ] Voraussetzung: Spotify-OAuth pro Owner (Backlog: SSO via Spotify)

### 🐞 Bekannte Bugs / kleine UI-Fixes (vom User 2026-05 gemeldet)
- [x] **Mobile-Bug Create-Event-Dialog**: `grid-cols-2` ohne Breakpoint hat Event-Datum + Voting-Ende auf schmalen Screens überlappen lassen → gefixt zu `grid-cols-1 sm:grid-cols-2` (`AdminDashboard.jsx` + `AdminEventEdit.jsx` Event-Daten-Tab)
- [ ] **iTunes-Suche – Sortierung**: Treffer nach Bekanntheit/Popularität sortieren (je bekannter desto höher), nicht einfach iTunes-Default. Aktuell: erste 25 Treffer mit `previewUrl` werden auf 5 reduziert.
- [ ] **Besuchertracking**: IP, User-Agent, Verweildauer, Pfade für alle öffentlichen Seiten + Admin-Sicht in Auswertung

### 🔴 Phase 4 – Gruppen & Multi-Tenancy ✅ ERLEDIGT (2026-05)
- [x] Gruppen anlegen, eigene Event-Seite pro Gruppe (`/g/<slug>`)
- [x] Mitglieder per Magic-Link einladen → Besitzer bestätigt → Rollen: Besitzer / Co-Organisator / Read-only
- [ ] Stripe-Subscription pro Gruppe (Backlog → siehe Phase 5)
- [x] Events sind an eine Gruppe gebunden (`group_id` auf jedem Event, Filter im Dashboard)

### ⚪ Backlog (langfristig)
- [ ] Mehrsprachigkeit (DE/EN/ES/IT/FR + meistgesprochene Sprachen)
- [ ] Magic-Mode: nur iTunes-Titel vorschlagen, für die ein Spotify-Link existiert
- [ ] Privatparty-Modus mit Spotify (Gäste fügen Songs hinzu, automatische Spotify-Playlist)
- [ ] SSO via Meta / LinkedIn / Gmail
- [ ] Jeder Registrierte kann eigene Events anlegen + bisherige Abstimmungen sehen
- [ ] Events public/private nach Location gruppiert
- [ ] Gästelisten mit personalisierten Fragen (Erwachsene/Kinder, Essensvorlieben)
- [ ] Gästeliste privat / öffentlich / mit Direct-Link & Code
- [ ] Magic-Link Status-Update + Browser-Persistierung (RSVP-Update)
- [ ] Gutscheinfunktion nur mit Abo (1 Event kostenlos testen, Abo per Gutscheincode)
- [ ] Fun Mode: Dresscode + Magic-Mode-Aufgaben (random verteilt)
- [ ] Öffentliche Mitbringliste (gegen doppelte Mitbringsel)
- [ ] Apple/Google Wallet für Gutscheine
- [ ] Use-Case Geburtstage / Hochzeiten (Marketing-Hook: Gästeliste + Playlist + RSVP)

### ✅ Aus User-Dump 2026-05 bereits erledigt (Referenz, nicht doppelt umsetzen)
- E-Mail-Pflicht für Gutschein ✅
- Voucher-Card mit Screenshot-Hinweis ✅
- Events nicht löschbar (DELETE → 410 Gone) ✅
- Filter „Aktive" vs. „Nur inaktive" (ohne `include_inactive`) ✅
- iTunes Quick-Add ohne Dialog-Close + grüne Bestätigung ✅
- Demo-Button heißt jetzt „Magic Event anlegen" und legt immer neues Event mit Random-Genre an ✅
- Gutschein optional (Toggle pro Event) ✅
- Gruppen + 3 Rollen + Einladungs-Flow + Owner-Bestätigung ✅
- Jede Gruppe hat eigene Event-Seite (`/g/<slug>`) ✅
- Event duplizieren ✅
- Floating Voucher-Pill als Voucher-Fortschritt oben ✅
- Voucher-Titel + Text editierbar mit Platzhaltern (`{threshold}`, `{s}`) ✅
- Key Stats pro Event-Card (Bewertungen / Gäste / Gutscheine) ✅

---

## Known Gaps
- Strato SMTP nur, wenn `SMTP_USER` + `SMTP_PASSWORD` gesetzt; sonst Magic-Link im Backend-Log + UI-Hinweis (Dev-Mode)
- Voting-Status aktuell binär (`voting_open` über Voting-End-Zeit). Saubere `draft/active/closed`-States kommen in Phase 2.

## Test Credentials
Siehe `/app/memory/test_credentials.md`

## Claude-Code-Handoff
Vollständige Dokumentation für den Umzug zu Claude Code liegt unter `/app/docs/`:
- `README.md` – Einstieg & Don'ts
- `VISION.md` – Produkt-Vision, Personas, Loops
- `ARCHITECTURE.md` – Stack, Repo-Layout, Hosting, Auth-Flow
- `DATA_MODEL.md` – Mongo-Collections + Indizes
- `API.md` – REST-Referenz
- `BACKLOG.md` – Priorisierte Roadmap
- `SETUP.md` – Lokales Setup ohne Emergent
