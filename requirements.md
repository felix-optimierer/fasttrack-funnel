# Fast-Track Funnel – Produktanforderungen

## Bestehender Funnel

Die bestehende Website bietet kostenlose Inhalte für Physiopraxis-Inhaber: Traumwebseite-Anleitung, KI-Report, Exit-Plan und Selbstzahler-Report. Die vorhandenen Landingpages, Dankeseiten und Buchungswege einschließlich des Selbstzahler-Kontexts bleiben bestehen. Design, Formulare, Tracking, Datenschutz und Einbettungen werden durch die folgende Copy-Anpassung nicht verändert. Die bisherige Umsetzungshistorie steht in `todo.md`.

## Angebotsbezeichnung

Das Buchungsangebot heißt in sämtlichen sichtbaren Website-Texten und SEO-Titeln bzw. -Beschreibungen **„kostenlose Praxisanalyse“**. Am Satzanfang ist **„Kostenlose Praxisanalyse“** zulässig; in Fließtexten bleibt die grammatikalisch passende Beugung erhalten. Alte KI-, 1:1-, Bindestrich- und getrennt geschriebene Varianten sowie der Tippfehler „KI-Praxsanalyse“ werden nicht als Angebotsname verwendet. Buchungs-CTAs lauten **„Jetzt kostenlose Praxisanalyse buchen“**.

Die Regel gilt für alle Client-Seiten und Komponenten, zentrale und direkt gesetzte SEO-Texte sowie relevante serverseitige nutzersichtbare Texte. KI wird ausschließlich aus dieser Angebotsbezeichnung entfernt. Eigenständige Inhalte über KI-Report, KI-Agenten, KI-Strategien und KI-Mitarbeiter bleiben erhalten.

URLs, Trackingquellen, UTM-Parameter, IDs, WhatsApp-Keywords, Videoeinbettungen und Calendly-Konfiguration bleiben unverändert. Auch die Buchungs-URL für den Selbstzahler-Kontext und bestehende Weiterleitungen bleiben erhalten. Historische Einträge in `todo.md` sind keine aktuelle Website-Copy und werden nicht rückwirkend umgeschrieben.

## Regression und sichere Prüfung

Gezielte, isolierte Vitest-Tests prüfen gerenderte Angebotsnamen und CTAs, SEO-Eingaben sowie den Erhalt von KI-Inhalten, Buchungs-URLs, Trackingquellen und Video-IDs. Ein Quelltexttest prüft Client und Server zusätzlich auf alte Angebotsvarianten einschließlich Tippfehlern. `pnpm check` muss erfolgreich sein. Die Prüfung verwendet weder echte externe APIs noch Datenbank-Schreibzugriffe oder vollständige Integrationstests.
