const ORIGIN = "https://go.physiofreiheit.de";
const paths: Record<
  string,
  { title: string; description: string; private: boolean }
> = {
  "/praxis-wachstumsplan": {
    title: "Dein Praxis-Wachstumsplan – Kostenlos | Physio Freiheit",
    description:
      "Finde deinen ersten Engpass, drei nächste Hebel und deinen 30-Tage-Startplan für mehr Gewinn bei weniger Behandlungsstunden.",
    private: false,
  },
  "/praxis-wachstumsplan/start": {
    title: "Deinen Praxis-Wachstumsplan erstellen | Physio Freiheit",
    description:
      "Beschreibe deine Praxis und erhalte deinen persönlichen Wachstumsplan.",
    private: true,
  },
  "/danke-praxis-wachstumsplan": {
    title: "Dein Praxis-Wachstumsplan – Nächste Schritte | Physio Freiheit",
    description:
      "Prüfe deinen persönlichen Plan und besprich ihn freiwillig in einer kostenlosen Praxisanalyse.",
    private: true,
  },
  "/praxis-wachstumsplan/ergebnis": {
    title: "Dein persönlicher Praxis-Wachstumsplan | Physio Freiheit",
    description:
      "Dein privater Praxis-Wachstumsplan mit Engpass, Hebeln und 30-Tage-Startplan.",
    private: true,
  },
};
function canonicalGrowthPath(path: string) {
  try {
    path = decodeURIComponent(path);
  } catch {}
  return path.toLowerCase().replace(/\/+$/, "") || "/";
}
export function isPrivateGrowthPath(path: string) {
  return paths[canonicalGrowthPath(path)]?.private ?? false;
}
export function renderGrowthSeo(html: string, pathname: string) {
  pathname = canonicalGrowthPath(pathname);
  const config = paths[pathname];
  if (!config) return html;
  html = html.replace(
    /<title>[^<]*<\/title>/i,
    `<title>${config.title}</title>`
  );
  const values: Record<string, string> = {
    description: config.description,
    "og:title": config.title,
    "og:description": config.description,
    "twitter:title": config.title,
    "twitter:description": config.description,
    "og:url": ORIGIN + pathname,
    "og:image": ORIGIN + "/manus-storage/og-image_4af61512.png",
    "twitter:image": ORIGIN + "/manus-storage/og-image_4af61512.png",
    robots: config.private ? "noindex, nofollow, noarchive" : "index, follow",
  };
  html = html.replace(
    /<meta\s+(?:name|property)="([^"]+)"\s+content="[^"]*"\s*\/?>/gi,
    (tag, key) =>
      values[key]
        ? tag.replace(/content="[^"]*"/, `content="${values[key]}"`)
        : tag
  );
  html = html.replace(
    /(<link\s+rel="canonical"\s+href=")[^"]*("\s*\/?>)/i,
    `$1${ORIGIN + pathname}$2`
  );
  html = html.replace(
    "</head>",
    '<meta name="referrer" content="no-referrer" /></head>'
  );
  if (config.private) {
    // Remove session replay/marketing before any private fragment or form data is available.
    html = html.replace(
      /<script\b[^>]*src="https:\/\/vt\.physiofreiheit\.de\/[^\"]*"[^>]*>\s*<\/script>/gi,
      ""
    );
    html = html.replace(
      /<script>\s*function loadDeferredScripts\(\)[\s\S]*?<\/script>/i,
      ""
    );
  } else {
    const content = `<article class="seo-growth-content" style="max-width:960px;margin:0 auto;padding:32px;color:#edf1f6;background:#0a1628;font-family:system-ui,sans-serif"><h1>Dein Praxis-Wachstumsplan</h1><p>Finde deinen aktuell größten Engpass und erhalte deinen persönlichen Wachstumsplan mit drei spezifischen Hebeln für mehr Gewinn bei weniger Behandlungsstunden.</p><p>Beantworte Fragen zu deiner Physiopraxis. Deine Website wird bereits während des Fragebogens analysiert. Du erhältst einen persönlichen Plan und entscheidest danach selbst, ob du eine kostenlose Praxisanalyse buchen möchtest.</p><h2>Dein erster Engpass und drei nächste Hebel</h2><p>Dein Zielbild, eine nachvollziehbare Engpasshypothese, wirtschaftliche Orientierung, drei priorisierte Schritte, ein 30-Tage-Startplan und eine Nicht-zuerst-Liste.</p><h2>Ein eigenes System für deine Praxis</h2><p>No-Competition-Highlight, Bewerbersichtbarkeit und Gehaltsoptimierung vor neuen Recruiting-Kampagnen. Kostenoptimierte Online-Umsätze und passende Transformationsangebote für dein Team. Expertenpositionierung und ein patientenfreier Freitag als dein Zielbild.</p><p><a href="/praxis-wachstumsplan/start">Meinen kostenlosen Praxis-Wachstumsplan erstellen</a></p><h2>So funktioniert es</h2><p>Beschreibe deine Ausgangslage, gib deine WhatsApp-Nummer für die angeforderte Auslieferung an und erhalte deinen persönlichen Startplan. Die Seite zeigt den tatsächlichen Erstellungs- und Versandstatus. Das persönliche Gespräch ist freiwillig.</p><h2>PhysioFreiheit</h2><p>Robin Nürnberg und Felix Brandt begleiten Physiopraxisinhaber. 200+ begleitete Praxen, dreifach TÜV-zertifiziert. Der Plan bietet eine automatisierte Orientierung, keine garantierten Gewinne oder Einstellungen.</p><p><a href="/praxis-wachstumsplan/start">Meinen kostenlosen Praxis-Wachstumsplan erstellen</a></p><p><a href="https://erfolg-magazin.de/100-berater-des-jahres-2027.html">Top 100 Berater des Jahres 2027 – ERFOLG Magazin, Anzeigensonderveröffentlichung</a></p><p><a href="/">Alle kostenlosen Inhalte</a> · <a href="/datenschutz">Datenschutz</a> · <a href="/impressum">Impressum</a></p></article>`;
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root"></div>${content}`
    );
  }
  return html;
}
