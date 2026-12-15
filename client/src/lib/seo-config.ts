/**
 * Zentrale SEO-Konfiguration für alle Seiten.
 * Jede Seite hat einen individuellen Titel und eine Meta-Beschreibung.
 */

const BASE_URL = "https://go.physiofreiheit.de";
const BRAND = "Physio Freiheit";

export interface PageSEO {
  title: string;
  description: string;
  canonical: string;
}

export const SEO_CONFIG: Record<string, PageSEO> = {
  home: {
    title: `Kostenlose Inhalte für Physiotherapie-Praxisinhaber | ${BRAND}`,
    description:
      "Kostenlose Inhalte für Physiopraxis-Inhaber: KI-Report, Exit-Plan, Traumwebseite und Selbstzahler-Report. Dreifach TÜV-zertifiziert.",
    canonical: `${BASE_URL}/`,
  },
  traumwebseite: {
    title: `Traumwebseite in 60 Minuten per KI-Agent | ${BRAND}`,
    description:
      "Als Praxisinhaber deine DSGVO-konforme Praxis-Webseite in unter 60 Minuten per KI-Agent bauen lassen – ohne Technikkenntnisse, ohne Agentur, ohne Baukasten. Über 200x bewiesen.",
    canonical: `${BASE_URL}/traumwebseite`,
  },
  anleitung: {
    title: `9 Fallstudien: Praxis-Webseite per KI-Agent | ${BRAND}`,
    description:
      "Sieh dir 9 echte Fallstudien an, wie Physiotherapie-Praxen ihre Webseite in unter 60 Minuten per KI-Agent erstellt haben. Schritt-für-Schritt-Anleitung inklusive.",
    canonical: `${BASE_URL}/anleitung`,
  },
  kiReport: {
    title: `Der Physiopraxis KI-Report 2026 – Kostenlos | ${BRAND}`,
    description:
      "Die 3 KI-Strategien, die deine Praxis 2026 revolutionieren. Die 5 fatalsten Fehler, die 90% aller Physiopraxen machen. Jetzt kostenlos sichern.",
    canonical: `${BASE_URL}/ki-report`,
  },
  exitPlan: {
    title: `Der 5-Schritte Exit-Plan für Praxisinhaber | ${BRAND}`,
    description:
      "Der exakte Plan, mit dem über 200 Praxisinhaber ihre Behandlungszeit reduziert und mehr Gewinn auf dem Konto haben. Jetzt kostenlos sichern.",
    canonical: `${BASE_URL}/exit-plan`,
  },
  selbstzahler: {
    title: `Selbstzahler-Angebote mit deinem Praxisteam verkaufen | ${BRAND}`,
    description:
      "Kostenloser Report für Physiopraxis-Inhaber: Wie dein Team Selbstzahler-Angebote verkauft und du kassenunabhängige Online-Umsätze aufbaust. Kostenlosen Report sichern.",
    canonical: `${BASE_URL}/selbstzahler`,
  },
  dankeSelbstzahler: {
    title: `Selbstzahler-Report vorgemerkt – Deine nächsten Schritte | ${BRAND}`,
    description:
      "Dein Selbstzahler-Report wird finalisiert. Buche in der Zwischenzeit deine kostenlose Praxisanalyse und passe die Strategie auf deine Physiopraxis an.",
    canonical: `${BASE_URL}/danke-selbstzahler`,
  },
  webseiteTermin: {
    title: `Kostenlose Praxisanalyse buchen | ${BRAND}`,
    description:
      "Sichere dir deine kostenlose Praxisanalyse mit einem Physio-Freiheit-Experten. Erfahre, wie du deine Praxis mit KI auf das nächste Level bringst.",
    canonical: `${BASE_URL}/webseite-termin`,
  },
  kiReportTermin: {
    title: `Kostenlose Praxisanalyse nach KI-Report | ${BRAND}`,
    description:
      "Dein KI-Report ist auf dem Weg. Sichere dir jetzt deine kostenlose Praxisanalyse und erfahre, wie du die KI-Strategien in deiner Praxis umsetzt.",
    canonical: `${BASE_URL}/ki-report-termin`,
  },
  exitPlanTermin: {
    title: `Kostenlose Praxisanalyse nach Exit-Plan | ${BRAND}`,
    description:
      "Dein Exit-Plan ist auf dem Weg. Sichere dir jetzt deine kostenlose Praxisanalyse und erfahre, wie du den Exit-Plan in deiner Praxis umsetzt.",
    canonical: `${BASE_URL}/exit-plan-termin`,
  },
  dankeTermin: {
    title: `Termin bestätigt – Nächste Schritte | ${BRAND}`,
    description:
      "Dein Termin ist gebucht. Hier findest du die nächsten Schritte zur Vorbereitung auf deine kostenlose Praxisanalyse mit Physio Freiheit.",
    canonical: `${BASE_URL}/danke-termin`,
  },
  notFound: {
    title: `Seite nicht gefunden | ${BRAND}`,
    description:
      "Diese Seite existiert nicht. Kehre zur Startseite zurück und entdecke kostenlose Inhalte für Physiotherapie-Praxisinhaber.",
    canonical: `${BASE_URL}/`,
  },
};
