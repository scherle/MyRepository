import React from "react";
import { Link } from "react-router-dom";
import { Disc3, ArrowLeft } from "lucide-react";
import Footer from "../components/Footer";

export default function Impressum() {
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
          Pflichtangaben
        </p>
        <h1 className="font-heading text-4xl sm:text-5xl font-black tracking-tight mb-10" data-testid="impressum-title">
          Impressum
        </h1>

        <section className="space-y-6 text-sm leading-relaxed text-zinc-300">
          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">Anbieter im Sinne von § 5 DDG</h2>
            <p>
              Steffen Scherle<br />
              Klenzestraße 18<br />
              80469 München<br />
              Deutschland
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">Kontakt</h2>
            <p>
              E-Mail: <a href="mailto:party-pilot@scherle.de" className="text-brand-secondary hover:text-white">party-pilot@scherle.de</a><br />
              Telefon: <a href="tel:+491712229796" className="text-brand-secondary hover:text-white">+49 171 2229796</a>
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">Umsatzsteuer</h2>
            <p>
              Privates, nicht-gewerbliches Angebot. Es werden keine Umsätze generiert; eine Umsatzsteuer-Identifikationsnummer
              im Sinne von § 27 a UStG liegt nicht vor.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">Inhaltlich verantwortlich gemäß § 18 Abs. 2 MStV</h2>
            <p>
              Steffen Scherle, Klenzestraße 18, 80469 München, Deutschland
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">EU-Streitschlichtung</h2>
            <p>
              Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit:{" "}
              <a href="https://ec.europa.eu/consumers/odr/" target="_blank" rel="noreferrer" className="text-brand-secondary hover:text-white break-all">
                https://ec.europa.eu/consumers/odr/
              </a>
              . Wir sind nicht bereit oder verpflichtet, an einem Streitbeilegungsverfahren vor einer
              Verbraucherschlichtungsstelle teilzunehmen.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">Haftung für Inhalte</h2>
            <p>
              Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene Inhalte auf diesen Seiten nach den
              allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 DDG sind wir als Diensteanbieter jedoch nicht verpflichtet,
              übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen,
              die auf eine rechtswidrige Tätigkeit hinweisen.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">Haftung für Links</h2>
            <p>
              Unser Angebot enthält Links zu externen Webseiten Dritter, auf deren Inhalte wir keinen Einfluss haben.
              Deshalb können wir für diese fremden Inhalte auch keine Gewähr übernehmen. Für die Inhalte der verlinkten
              Seiten ist stets der jeweilige Anbieter oder Betreiber der Seiten verantwortlich.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-white mb-2">Urheberrecht</h2>
            <p>
              Die durch den Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen dem deutschen
              Urheberrecht. Beiträge Dritter sind als solche gekennzeichnet. Cover-Artwork und 30-Sekunden-Vorschauen
              werden über die öffentliche iTunes-Search-Schnittstelle der Apple Inc. eingebunden; die Rechte verbleiben
              bei den jeweiligen Rechteinhabern.
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
