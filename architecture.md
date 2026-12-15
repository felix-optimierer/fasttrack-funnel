# Architektur und Design

## Bestehendes Projekt

fasttrack-funnel bleibt im bestehenden Manus-Repository mit GitHub-Mirror und Coolify-/Hetzner-Deployment. React 19, TypeScript, Tailwind 4, Wouter und Vite; Express/tRPC mit Drizzle/MySQL. pnpm dev startet den bestehenden Server, pnpm build erzeugt dist/public und dist/index.js. Keine Neuinitialisierung. Servercreds niemals im Clientbundle.

## Design

Bestehender Authority-Vault-Stil: tiefes Navy, Gold, klare große Headlines, hochwertige Original-Assets, Logo und drei unverzerrte TÜV-Siegel. Nutzenorientierte Du-Ansprache mit PhysioFreiheit-Markenwortschatz. Goldene primäre Aktionen, grüner WhatsApp-Chat, ruhige Übergänge und reduzierte Bewegung bei prefers-reduced-motion. Neuer Fragebogen nutzt die vorhandene Typografie und einen fokussierten Einzelspaltenfluss; die Landingpage nutzt die vorhandene Hero-/Proof-Struktur. Kein Rebranding vorhandener Ressourcen.

## Neue Ressource

Gemeinsamer validierter Vertrag in shared/wachstumsplan.ts. Neue Clientseiten unter client/src/pages und zusätzliche Endpunkte unter /api/wachstumsplan. Backend in server/wachstumsplan: sicherer Websitecrawl, versioniertes kuratiertes Wissen, deterministische Regeln/Berechnung, optionale serverseitige KI-Erklärung, dauerhafte MySQLzustände und eigener WhatsAppadapter. Privater Zugriff per kryptographischem Bearertoken, Hash in Datenbank, im Client Sessionstorage bzw. URLfragment; nie in Analytics/Referrer. Start nach Websiteeingabe, Abschluss erst nach Contact-/Answervalidierung und bestätigter atomarer Leadspeicherung. Wiederholungen verwenden denselben Vorgang. Langlebige Zustände in DB, kein Erfolgsfallback aus Prozessspeicher. Betrieb auf dem bestehenden Nodecontainer; auf Neustart unterbrochene Verarbeitung bei autorisiertem Statusabruf fortsetzen, begrenzte Leases verhindern doppelte Arbeit.

Die Websiteanalyse behandelt HTML als nicht vertrauenswürdige Daten. Nur öffentliche HTTP(S)-Ziele, gepinnte öffentliche DNSadressen pro Request, validierte Redirects, begrenzte same-origin-Seiten und Textmenge. Rankings/AIvisibility ohne reale Messquelle werden offen als nicht gemessen gekennzeichnet. Berechnungen erfolgen außerhalb der KI. Neue SQLmigration additiv und separat vor Deployment, Tests ausschließlich auf isolierter Datenbank. WhatsApp-Annahme und endgültige Zustellung bleiben getrennte Zustände; ohne verifizierten Adapter wird kein Versand behauptet und ein echter direkter Chatweg angeboten.

Eine zusätzliche Google-Places-Abfrage nach Abgabe verwendet vorhandene serverseitige Maps-Proxydaten. Bewertungen werden nur übernommen, wenn das verknüpfte Website-Hostname exakt zur angegebenen Praxis passt. Adresse und Google-Quelle werden ausgegeben; die Namenssuche ist kein lokales Keyword-Ranking. Höchstens zwei Requests mit je acht Sekunden Timeout pro Erstellungsversuch, kein Kontakt oder privater Zugriffsschlüssel an Google. Der neue CRM-Aufruf ist auf insgesamt 60 Sekunden begrenzt; bestehende Funnelaufrufe behalten ihr Verhalten.
