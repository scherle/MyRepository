import React from "react";
import { Link } from "react-router-dom";
import { Disc3, ArrowLeft } from "lucide-react";
import Footer from "../components/Footer";

export default function Datenschutz() {
  return (
    <div className="relative min-h-screen bg-black">
      <header className="relative z-10">
        <div className="mx-auto max-w-7xl px-6 md:px-10 py-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-heading text-xl font-black tracking-tight" data-testid="brand-logo">
            <Disc3 className="h-6 w-6 text-brand-primary" strokeWidth={2.5} />
            <span><span className="neon-text-primary">Party-</span>Pilot</span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Zurück
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-6 md:px-10 py-12">
        <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-3">
          DSGVO · TTDSG
        </p>
        <h1 className="font-heading text-4xl sm:text-5xl font-black tracking-tight mb-10" data-testid="datenschutz-title">
          Datenschutzerklärung
        </h1>

        <section className="space-y-6 text-sm leading-relaxed text-zinc-300">
          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">1. Verantwortlicher</h2>
            <p>
              Steffen Scherle, Klenzestraße 18, 80469 München, Deutschland<br />
              E-Mail: <a href="mailto:party-pilot@scherle.de" className="text-brand-secondary hover:text-white">party-pilot@scherle.de</a>
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">2. Allgemeines</h2>
            <p>
              Wir verarbeiten personenbezogene Daten ausschließlich nach Maßgabe der EU-Datenschutz-Grundverordnung (DSGVO),
              des Bundesdatenschutzgesetzes (BDSG) und des Telekommunikation-Telemedien-Datenschutz-Gesetzes (TTDSG).
              Diese Erklärung informiert über Art, Umfang und Zweck der Verarbeitung beim Aufruf und der Nutzung von Party-Pilot.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">3. Hosting</h2>
            <p>
              Die Anwendung wird in einer Kubernetes-Cloud-Umgebung der Emergent (Emergent Labs Inc.) betrieben.
              Beim Aufruf der Seite erhebt der Hosting-Provider technisch erforderliche Server-Logs (IP-Adresse, User-Agent,
              Zeitstempel, abgerufene Ressource). Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an
              einem stabilen, sicheren Betrieb).
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">4. Welche Daten wir aktiv verarbeiten</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong className="text-white">Bewertungs-/Voting-Daten:</strong> pro Gerät erzeugen wir eine zufällige
                Gast-ID, die im lokalen Speicher (LocalStorage) Deines Browsers abgelegt wird. Die Gast-ID dient der
                Zuordnung Deiner Bewertungen und enthält keine personenbezogenen Daten.
              </li>
              <li>
                <strong className="text-white">Bewertungen:</strong> Sterne-Rating (1–5) pro Song wird zusammen mit
                der Gast-ID und der Event-ID gespeichert. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung
                der Voting-Funktion).
              </li>
              <li>
                <strong className="text-white">Drink-Gutschein:</strong> Wenn Du am Ende des Votings einen Gutschein
                anforderst, speichern wir Deine E-Mail-Adresse zusammen mit dem ausgegebenen Gutschein-Code. Zweck:
                Nachvollziehbarkeit der Gutschein-Ausgabe gegenüber dem Bar-Betreiber. Rechtsgrundlage: Art. 6 Abs. 1
                lit. b DSGVO.
              </li>
              <li>
                <strong className="text-white">Admin-Zugang (Magic-Link / Demo-Login):</strong> für die Anmeldung im
                Admin-Bereich verarbeiten wir die E-Mail-Adresse des Admin-Nutzers. Rechtsgrundlage: Art. 6 Abs. 1
                lit. b DSGVO.
              </li>
              <li>
                <strong className="text-white">Geplante Tracking-Funktion:</strong> Zur Anzeige aggregierter Reichweiten
                (Seitenaufrufe pro Event, ungefähre Verweildauer) ist die Erhebung von IP-Adresse, User-Agent und der
                aufgerufenen Pfade vorgesehen. Solange diese Funktion noch nicht aktiv ist, findet keine entsprechende
                Verarbeitung statt. Sobald aktiviert, wird diese Erklärung automatisch aktualisiert. Rechtsgrundlage:
                Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an Reichweitenmessung).
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">5. Speicherdauer</h2>
            <p>
              Voting-Daten und Gutschein-Codes werden bis zur Löschung des zugehörigen Events bzw. bis zum Widerruf
              gespeichert. Server-Logs werden i. d. R. nach 14 Tagen aggregiert oder gelöscht.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">6. Empfänger / Auftragsverarbeiter</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong className="text-white">Hosting:</strong> Emergent Labs Inc. (Kubernetes-Cloud).
              </li>
              <li>
                <strong className="text-white">E-Mail-Versand:</strong> Strato AG (SMTP), für den Versand des Magic-Links.
              </li>
              <li>
                <strong className="text-white">iTunes Search API:</strong> Apple Inc. – wir laden Cover-Artwork und
                30-Sekunden-Vorschauen direkt von Apples öffentlichen Servern. Beim Abruf wird Deine IP-Adresse an
                Apple übertragen.
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">7. Cookies / LocalStorage</h2>
            <p>
              Wir setzen keine Tracking-Cookies. Im LocalStorage Deines Browsers wird ausschließlich die zufällig erzeugte
              Gast-ID gespeichert (siehe Ziffer 4). Du kannst diese jederzeit über die Einstellungen Deines Browsers löschen.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">8. Deine Rechte</h2>
            <p>
              Du hast nach DSGVO das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17),
              Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) sowie das Widerspruchsrecht
              (Art. 21). Sende uns dazu eine formlose Nachricht an{" "}
              <a href="mailto:party-pilot@scherle.de" className="text-brand-secondary hover:text-white">party-pilot@scherle.de</a>.
              Außerdem kannst Du Dich an die zuständige Aufsichtsbehörde wenden (Bayerisches Landesamt für Datenschutzaufsicht).
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">9. Änderungen</h2>
            <p>
              Wir passen diese Datenschutzerklärung an, sobald Änderungen an der Verarbeitung dies erforderlich machen.
              Stand: {new Date().toLocaleDateString("de-DE", { year: "numeric", month: "long" })}.
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
