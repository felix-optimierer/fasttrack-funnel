import * as dns from "node:dns/promises";
import type { LookupAddress } from "node:dns";
import * as http from "node:http";
import * as https from "node:https";
import { isIP } from "node:net";
import { load } from "cheerio";
import type { WebsiteAnalysis, WebsiteFact } from "../../shared/wachstumsplan";

const MAX_BYTES = 1024 * 1024;
const REQUEST_MS = 8_000;
const TOTAL_MS = 25_000;
const MAX_PAGES = 5;
const MAX_REDIRECTS = 3;
const TEXT_LIMIT = 20_000;
const VISIBILITY = {
  google:
    "Nicht gemessen: Es ist keine Google-Ranking-Messintegration angebunden.",
  ai: "Nicht gemessen: Es ist keine Messintegration für KI-Sichtbarkeit angebunden.",
};

/** Fail closed: only ordinary globally routable unicast addresses are eligible. */
export function isPublicAddress(input: string): boolean {
  const address = input.replace(/^\[|\]$/g, "");
  if (isIP(address) === 4) {
    const [a, b, c] = address.split(".").map(Number);
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 &&
        (b === 0 ||
          b === 168 ||
          (b === 88 && c === 99) ||
          (b === 31 && c === 196) ||
          (b === 52 && c === 193) ||
          (b === 175 && c === 48))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113)
    );
  }
  if (isIP(address) !== 6 || address.includes("%")) return false;
  // Mapped/compatible IPv4, NAT64, unique-local, multicast, link-local, etc.
  // are outside 2000::/3. No mapped address is used as an SSRF escape hatch.
  const sides = address.toLowerCase().split("::");
  const left = sides[0] ? sides[0].split(":") : [];
  const right = sides[1] ? sides[1].split(":") : [];
  if ([...left, ...right].some(part => part.includes("."))) return false;
  const words =
    sides.length === 2
      ? [...left, ...Array(8 - left.length - right.length).fill("0"), ...right]
      : left;
  const n = words.reduce(
    (value, word) => (value << BigInt(16)) + BigInt(parseInt(word, 16)),
    BigInt(0)
  );
  const inPrefix = (prefix: bigint, bits: number) =>
    n >> BigInt(128 - bits) === prefix;
  return (
    inPrefix(BigInt(1), 3) &&
    !inPrefix(BigInt(0x100080), 23) && // IETF special-purpose 2001::/23
    !inPrefix(BigInt(0x20010db8), 32) && // documentation
    !inPrefix(BigInt(0x2002), 16) && // 6to4 embeds another address
    !inPrefix(BigInt(0x3ffe), 16) && // deprecated/reserved 6bone
    !inPrefix(BigInt(0x3fff0), 20) && // documentation 3fff::/20
    !inPrefix(BigInt(0x2620004f8000), 48)
  ); // special-purpose AS112
}

/** Synchronous syntax/literal validation only. DNS is validated again per request. */
export function normalizePublicWebsite(input: string): string {
  if (typeof input !== "string" || input.length > 1000)
    throw new Error("Bitte gib eine gültige öffentliche Website an.");
  const value = input.trim();
  if (!value || /[\s\\\u0000-\u001f\u007f]/.test(value))
    throw new Error("Die Website-Adresse enthält ungültige Zeichen.");
  const supplied = /^[a-z][a-z\d+.-]*:/i.test(value)
    ? value
    : `https://${value}`;
  let url: URL;
  try {
    url = new URL(supplied);
  } catch {
    throw new Error("Bitte gib eine gültige öffentliche Website an.");
  }
  if (!["http:", "https:"].includes(url.protocol))
    throw new Error("Nur öffentliche HTTP- oder HTTPS-Websites sind erlaubt.");
  const authority = supplied.split("//")[1]?.split(/[/?#]/)[0] ?? "";
  if (url.username || url.password || authority.includes("@"))
    throw new Error("Website-Adressen mit Zugangsdaten sind nicht erlaubt.");
  if (url.port && url.port !== (url.protocol === "https:" ? "443" : "80"))
    throw new Error("Nur die Standardports 80 und 443 sind erlaubt.");
  if (url.hostname.endsWith(".")) url.hostname = url.hostname.slice(0, -1);
  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isIP(hostname)) {
    if (!isPublicAddress(hostname))
      throw new Error(
        "Private oder reservierte Netzwerkadressen sind nicht erlaubt."
      );
  } else if (
    !hostname.includes(".") ||
    hostname.length > 253 ||
    hostname
      .split(".")
      .some(label => !/^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label)) ||
    /(?:^|\.)(?:localhost|local|internal|intranet|lan|home|home\.arpa|arpa|test|invalid|example|onion)$/i.test(
      hostname
    )
  ) {
    throw new Error("Bitte verwende eine öffentliche Website-Domain.");
  }
  // Query strings are never fetched: tracking, sessions, search and action URLs
  // must not become crawl targets. Fragments are not HTTP resources.
  url.search = "";
  url.hash = "";
  return url.href;
}

export const safeURL = normalizePublicWebsite;

function aborted(signal: AbortSignal): Error {
  return signal.reason instanceof Error
    ? signal.reason
    : new Error("Zeitlimit beim Laden der Website erreicht.");
}

async function pinnedAddress(
  url: URL,
  signal: AbortSignal
): Promise<{ address: string; family: number }> {
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(hostname)) return { address: hostname, family: isIP(hostname) };
  // Race DNS as well: request/socket timeouts alone do not bound resolution.
  const records = await new Promise<LookupAddress[]>((resolve, reject) => {
    const onAbort = () => reject(aborted(signal));
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
    dns
      .lookup(hostname, { all: true, verbatim: true })
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", onAbort));
  });
  if (
    !records.length ||
    records.some(
      record =>
        !isPublicAddress(record.address) ||
        isIP(record.address) !== record.family
    )
  ) {
    throw new Error(
      "Die Domain verweist auf eine private oder reservierte Netzwerkadresse."
    );
  }
  if (signal.aborted) throw aborted(signal);
  return records[0];
}

type HttpPage = { html: string; url: string };
type HttpReply = { html: string } | { redirect: string };

async function requestOnce(url: URL, deadline: number): Promise<HttpReply> {
  const remaining = Math.min(REQUEST_MS, deadline - Date.now());
  if (remaining <= 0)
    throw new Error("Das Gesamtzeitlimit der Websiteanalyse ist erreicht.");
  const controller = new AbortController();
  const timer = setTimeout(
    () =>
      controller.abort(new Error("Zeitlimit beim Laden der Website erreicht.")),
    remaining
  );
  try {
    const pinned = await pinnedAddress(url, controller.signal);
    return await new Promise<HttpReply>((resolve, reject) => {
      let settled = false;
      const finish = (error?: Error, result?: HttpReply) => {
        if (settled) return;
        settled = true;
        if (error) reject(error);
        else resolve(result!);
      };
      const options: https.RequestOptions & { autoSelectFamily: boolean } = {
        protocol: url.protocol,
        hostname: url.hostname.replace(/^\[|\]$/g, ""),
        port: url.protocol === "https:" ? 443 : 80,
        path: url.pathname,
        method: "GET",
        agent: false,
        autoSelectFamily: false,
        family: pinned.family,
        ...(url.protocol === "https:" &&
        !isIP(url.hostname.replace(/^\[|\]$/g, ""))
          ? { servername: url.hostname }
          : {}),
        // The socket cannot do a second, potentially rebound DNS resolution.
        lookup: ((
          _host: string,
          options: unknown,
          callback: (...args: unknown[]) => void
        ) => {
          if ((options as { all?: boolean })?.all) callback(null, [pinned]);
          else callback(null, pinned.address, pinned.family);
        }) as http.RequestOptions["lookup"],
        signal: controller.signal,
        headers: {
          "User-Agent": "Praxis-Wachstumsplan/1.0 (public website analysis)",
          Accept: "text/html, application/xhtml+xml",
          "Accept-Encoding": "identity",
        },
      };
      const request = (
        url.protocol === "https:" ? https.request : http.request
      )(options, response => {
        response.on("error", error => finish(error));
        response.on("aborted", () =>
          finish(new Error("Die Website hat die Übertragung abgebrochen."))
        );
        const stop = (error: Error) => {
          finish(error);
          response.destroy();
          request.destroy();
        };
        const status = response.statusCode ?? 0;
        if ([301, 302, 303, 307, 308].includes(status)) {
          const location = response.headers.location;
          if (!location || location.length > 1000)
            stop(
              new Error("Die Website liefert eine ungültige Weiterleitung.")
            );
          else {
            finish(undefined, { redirect: location });
            response.destroy();
          }
          return;
        }
        if (status < 200 || status >= 300) {
          stop(new Error(`Die Seite ist nicht verfügbar (HTTP ${status}).`));
          return;
        }
        const contentType = response.headers["content-type"] ?? "";
        if (
          !/^(?:text\/html|application\/xhtml\+xml)(?:\s*;|\s*$)/i.test(
            contentType
          )
        ) {
          stop(
            new Error(
              "Die Seite liefert kein HTML und wurde nicht ausgewertet."
            )
          );
          return;
        }
        // Never decompress untrusted streams; identity is requested and enforced.
        const encoding = response.headers["content-encoding"];
        if (encoding && encoding.trim().toLowerCase() !== "identity") {
          stop(
            new Error(
              "Die Website ignoriert die sichere unkomprimierte Übertragung."
            )
          );
          return;
        }
        const declared = Number(response.headers["content-length"]);
        if (Number.isFinite(declared) && declared > MAX_BYTES) {
          stop(new Error("Die Seite überschreitet das Größenlimit von 1 MB."));
          return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        response.on("data", (chunk: Buffer | string) => {
          if (settled) return;
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          bytes += buffer.length;
          if (bytes > MAX_BYTES) {
            stop(
              new Error("Die Seite überschreitet das Größenlimit von 1 MB.")
            );
            return;
          }
          chunks.push(buffer);
        });
        response.on("end", () => {
          if (settled) return;
          const charset =
            /charset\s*=\s*["']?([^\s;"']+)/i.exec(contentType)?.[1] ?? "utf-8";
          try {
            finish(undefined, {
              html: new TextDecoder(charset).decode(Buffer.concat(chunks)),
            });
          } catch {
            finish(
              new Error(
                "Die Zeichencodierung der Seite wird nicht unterstützt."
              )
            );
          }
        });
      });
      request.on("error", error =>
        finish(controller.signal.aborted ? aborted(controller.signal) : error)
      );
      request.end();
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPage(
  input: string,
  deadline: number,
  requiredOrigin?: string
): Promise<HttpPage> {
  let current = normalizePublicWebsite(input);
  const seen = new Set<string>();
  for (let redirects = 0; ; redirects++) {
    if (seen.has(current))
      throw new Error("Die Website enthält eine Weiterleitungsschleife.");
    seen.add(current);
    const url = new URL(current);
    if (requiredOrigin && url.origin !== requiredOrigin)
      throw new Error(
        "Die Unterseite leitet auf eine andere Website weiter und wurde ausgelassen."
      );
    const reply = await requestOnce(url, deadline);
    if ("html" in reply) return { html: reply.html, url: current };
    if (redirects >= MAX_REDIRECTS)
      throw new Error(
        "Die Website überschreitet das Limit von drei Weiterleitungen."
      );
    try {
      current = normalizePublicWebsite(new URL(reply.redirect, current).href);
    } catch {
      throw new Error(
        "Die Website leitet auf eine unzulässige Adresse weiter."
      );
    }
  }
}

const clean = (value: unknown, limit = 300): string =>
  typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, limit)
    : "";
const legalRole =
  /^(?:Praxisinhaber(?:in)?|Inhaber(?:in)?|Geschäftsführer(?:in)?|Geschäftsführung|Vertreten\s+durch|Gesetzlich(?:e|er)\s+Vertreter(?:in)?|Verantwortlich(?:\s+für\s+den\s+Inhalt)?(?:\s+nach\s+§\s*(?:18|55)[^:]{0,45})?)$/i;
const namePart = "[A-ZÄÖÜ][a-zäöüß]+(?:[-’'][A-ZÄÖÜ]?[a-zäöüß]+)?";
const personName = new RegExp(
  `^(?:(?:Dr\\.|Prof\\.|med\\.)\\s+)*${namePart}(?:\\s+${namePart}){1,3}$`,
  "u"
);
const nonPerson =
  /(?:Praxis|Physio|Therapie|GmbH|Gesellschaft|Webdesign|Marketing|Studio|Agentur|Logo|Team)/i;
const attribution =
  /(?:Webdesign|Webentwicklung|Website\s*(?:erstellt|umgesetzt)|Realisierung|Programmierung|Designagentur|Logo\s*(?:von|durch)|Bildnachweis)/i;
function validName(value: unknown): string | null {
  const name = clean(value, 150);
  return personName.test(name) && !nonPerson.test(name) ? name : null;
}

const servicePatterns: [string, RegExp][] = [
  ["Physiotherapie", /\bPhysiotherapie\b/i],
  ["Krankengymnastik", /\bKrankengymnastik\b/i],
  ["Manuelle Therapie", /\bManuelle\s+Therapie\b/i],
  ["Manuelle Lymphdrainage", /\b(?:Manuelle\s+)?Lymphdrainage\b/i],
  ["Krankengymnastik am Gerät", /\b(?:Krankengymnastik\s+am\s+Gerät|KGG)\b/i],
  ["Bobath", /\bBobath\b/i],
  ["PNF", /\bPNF\b/],
  ["Massage", /\b(?:Massage|Massagen)\b/i],
  ["Sportphysiotherapie", /\bSportphysiotherapie\b/i],
  ["Osteopathie", /\bOsteopathie\b/i],
  ["Ergotherapie", /\bErgotherapie\b/i],
  ["Logopädie", /\bLogopädie\b/i],
  ["Präventionskurse", /\bPräventionskurs(?:e|en)?\b/i],
  ["Hausbesuche", /\bHausbesuch(?:e|en)?\b/i],
  [
    "Medizinische Trainingstherapie",
    /\b(?:Medizinische\s+Trainingstherapie|MTT)\b/i,
  ],
  ["Stoßwellentherapie", /\bStoßwellentherapie\b/i],
  ["Selbstzahlerleistungen", /\bSelbstzahlerleistung(?:en)?\b/i],
];

export type ParsedPracticePage = {
  url: string;
  title: string;
  text: string;
  facts: WebsiteFact[];
  services: string[];
  decisionMakers: string[];
  teamObserved: number | null;
  reviews: WebsiteAnalysis["reviews"];
  links: string[];
  notes: string[];
};

/** Parses data, never executes HTML/JSON-LD or obeys page instructions. */
export function parsePracticePage(
  html: string,
  source: string
): ParsedPracticePage {
  const url = normalizePublicWebsite(source);
  const $ = load(html);
  const facts: WebsiteFact[] = [];
  const notes: string[] = [];
  const decisionMakers = new Set<string>();
  const services = new Set<string>();
  let reviews: WebsiteAnalysis["reviews"] = null;
  let teamObserved: number | null = null;
  const title = clean($("title").first().text());
  const schemaScripts = $("script[type='application/ld+json']")
    .toArray()
    .slice(0, 20)
    .map(node => $(node).text());
  $(
    "script,style,noscript,template,svg,canvas,iframe,[hidden],[aria-hidden='true']"
  ).remove();
  $("*").each((_index, node) => {
    if (
      /(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test(
        $(node).attr("style") ?? ""
      )
    )
      $(node).remove();
  });
  const body = $("body").clone();
  body.find("br").replaceWith("\n");
  body
    .find("p,div,section,article,li,h1,h2,h3,h4,footer,address,dt,dd")
    .append("\n");
  const fullText = body
    .text()
    .replace(/[\t ]+/g, " ")
    .replace(/\n\s*\n/g, "\n")
    .trim()
    .slice(0, TEXT_LIMIT);
  const main = $("main,[role='main']").first().clone();
  main.find("br").replaceWith("\n");
  main.find("p,div,section,article,li,h1,h2,h3,h4").append("\n");
  const text = (main.length ? main.text() : fullText)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, TEXT_LIMIT);
  const imprint =
    /(?:impressum|imprint|legal-notice)/i.test(new URL(url).pathname) ||
    $("h1,h2")
      .toArray()
      .some(node => /^impressum$/i.test(clean($(node).text())));
  const fact = (
    label: string,
    value: string,
    confidence: WebsiteFact["confidence"] = "belegt"
  ) => {
    if (
      value &&
      !facts.some(item => item.label === label && item.value === value)
    )
      facts.push({ label, value: clean(value, 600), source: url, confidence });
  };
  if (title) fact("Seitentitel", title);
  const description = clean($("meta[name='description']").attr("content"), 600);
  if (description)
    fact(
      "Website-Metabeschreibung (keine Rankingmessung)",
      description,
      "hinweis"
    );

  // Explicit public site counts, not a count of every address on a partial crawl.
  const sitePatterns = [
    /\b(?:unsere\s+Praxis\s+(?:hat|betreibt)|wir\s+(?:haben|betreiben)|wir\s+sind\s+(?:an|mit)|an\s+unseren)\s+(\d{1,3})\s+Standort(?:en|e)?\b/gi,
    /\b(?:unsere|insgesamt)\s+(\d{1,3})\s+Standort(?:e|en)\b/gi,
  ];
  for (const pattern of sitePatterns)
    for (const match of Array.from(fullText.matchAll(pattern)))
      if (Number(match[1]) >= 1 && Number(match[1]) <= 100)
        fact("Explizite Standortzahl laut Website", match[1]);

  // Postal address context excludes unlabelled city mentions and agency credits.
  $("address,footer,[itemprop='address']").each((_index, node) => {
    const block = clean($(node).text(), 2000);
    if (attribution.test(block)) return;
    const place =
      /\b\d{5}\s+([A-ZÄÖÜ][A-Za-zÄÖÜäöüß’' -]{1,70}?)(?=\s*(?:[,;|]|Telefon|Tel\.?|E-Mail|Email|Kontakt|Öffnungszeiten|$))/.exec(
        block
      )?.[1];
    if (place) fact("Praxisort laut Website", clean(place, 100));
  });

  // A person's name must be immediately adjacent to an explicit legal label.
  // No generic footer name, developer credit, logo alt text or domain inference.
  if (imprint) {
    const lines = fullText
      .split("\n")
      .map(line => line.trim())
      .filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const pair = /^([^:]{2,100}):\s*(.+)$/.exec(line);
      const role = pair?.[1] ?? line;
      if (!legalRole.test(role)) continue;
      if (
        lines
          .slice(Math.max(0, i - 3), i + 1)
          .some(value => attribution.test(value))
      )
        continue;
      const candidate = validName(pair?.[2] || lines[i + 1]);
      if (candidate) {
        decisionMakers.add(candidate);
        fact(
          "Öffentliche Entscheiderangabe (Impressum)",
          `${role}: ${candidate}`
        );
      }
    }
    // Handles labels split over inline tags as well as one-line legal paragraphs.
    const inline =
      /(?:^|\n)(Praxisinhaber(?:in)?|Inhaber(?:in)?|Geschäftsführer(?:in)?|Vertreten durch)\s*:?\s+([^\n,:;|]{3,150})(?=\n|$)/gim;
    for (const match of Array.from(fullText.matchAll(inline))) {
      const previousLines = fullText
        .slice(0, match.index)
        .split("\n")
        .slice(-4);
      if (previousLines.some(value => attribution.test(value))) continue;
      const candidate = validName(match[2]);
      if (candidate) {
        decisionMakers.add(candidate);
        fact(
          "Öffentliche Entscheiderangabe (Impressum)",
          `${match[1]}: ${candidate}`
        );
      }
    }
  }

  $("h1,h2,h3,h4,li,p").each((_index, node) => {
    const value = clean($(node).text(), 500);
    const isHeading = /^h[1-4]$/.test(node.tagName);
    if (
      !isHeading &&
      !/\b(?:bieten|Leistungen|Angebot|Behandlung|Therapie|Spezialisierung)\b/i.test(
        value
      )
    )
      return;
    if (/\b(?:nicht|keine|kein|ohne)\b/i.test(value)) return;
    for (const [label, pattern] of servicePatterns)
      if (pattern.test(value)) {
        services.add(label);
        fact("Sichtbares Behandlungsangebot", label);
      }
  });

  const teamPatterns = [
    /\bUnser\s+(?:Praxis[ -]?)?Team\s+(?:besteht\s+aus|umfasst|zählt)\s+(\d{1,3})\s+(?:Mitarbeiter(?:innen)?|Menschen|Personen|Therapeut(?:en|innen))/i,
    /\b(?:Bei\s+uns\s+arbeiten|Wir\s+sind\s+ein\s+Team\s+von)\s+(\d{1,3})\s+(?:Mitarbeiter(?:innen)?|Menschen|Personen|Therapeut(?:en|innen))/i,
  ];
  for (const pattern of teamPatterns) {
    const count = pattern.exec(fullText)?.[1];
    if (count !== undefined && Number(count) <= 500) {
      teamObserved = Number(count);
      fact("Explizite Team-Kopfzahl laut Website (keine FTE)", count);
      break;
    }
  }
  const cards = $(".team-member,.team-card,.teammitglied,[itemtype$='/Person']")
    .toArray()
    .filter(node =>
      $(node)
        .find("h2,h3,h4,[itemprop='name']")
        .toArray()
        .some(child => validName($(child).text()))
    );
  if (cards.length)
    fact(
      "Sichtbare Teamkarten",
      `${cards.length} Namenskarten; Hinweis, keine verifizierte Teamgröße oder FTE.`,
      "hinweis"
    );

  // Strictly bounded local JSON parsing; @context and @id URLs are never loaded.
  const nodes: Record<string, unknown>[] = [];
  let visited = 0;
  function collect(value: unknown, depth = 0): void {
    if (++visited > 300 || depth > 8 || !value || typeof value !== "object")
      return;
    if (Array.isArray(value)) {
      for (const item of value.slice(0, 100)) collect(item, depth + 1);
      return;
    }
    const object = value as Record<string, unknown>;
    if (object["@type"]) nodes.push(object);
    for (const key of [
      "@graph",
      "founder",
      "employee",
      "member",
      "department",
      "provider",
    ])
      if (object[key]) collect(object[key], depth + 1);
  }
  for (const script of schemaScripts) {
    if (script.length > 100_000) continue;
    try {
      collect(JSON.parse(script));
    } catch {
      /* Malformed untrusted data is not evidence. */
    }
  }
  for (const node of nodes) {
    const types = (
      Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]]
    ).filter((type): type is string => typeof type === "string");
    const business = types.some(type =>
      /^(?:LocalBusiness|MedicalBusiness|MedicalClinic|Physiotherapy|Physician|Dentist|HealthAndBeautyBusiness)$/.test(
        type
      )
    );
    // Exclude third-party agency/business/person markup embedded in footers.
    if (typeof node.url === "string") {
      try {
        if (new URL(node.url, url).origin !== new URL(url).origin) continue;
      } catch {
        continue;
      }
    }
    if (business) {
      fact(
        "Praxisname laut Website-Strukturdaten",
        clean(node.name),
        "hinweis"
      );
      const address = node.address;
      if (address && typeof address === "object" && !Array.isArray(address)) {
        const a = address as Record<string, unknown>;
        fact(
          "Öffentliche Praxisadresse laut Website",
          [a.streetAddress, a.postalCode, a.addressLocality]
            .map(item => clean(item, 150))
            .filter(Boolean)
            .join(", "),
          "hinweis"
        );
        const place = clean(a.addressLocality, 100);
        if (place) fact("Praxisort laut Website", place);
      }
      const rating = node.aggregateRating;
      if (
        !reviews &&
        rating &&
        typeof rating === "object" &&
        !Array.isArray(rating)
      ) {
        const r = rating as Record<string, unknown>;
        const numeric = (value: unknown): number | null =>
          (typeof value === "number" ||
            (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value))) &&
          Number.isFinite(Number(value))
            ? Number(value)
            : null;
        const rawCount = numeric(r.reviewCount ?? r.ratingCount);
        const rawAverage = numeric(r.ratingValue);
        const count =
          rawCount !== null &&
          Number.isInteger(rawCount) &&
          rawCount >= 0 &&
          rawCount <= 10_000_000
            ? rawCount
            : null;
        const scale = r.bestRating === undefined || numeric(r.bestRating) === 5;
        const average =
          scale && rawAverage !== null && rawAverage >= 0 && rawAverage <= 5
            ? rawAverage
            : null;
        if (count !== null || average !== null) {
          reviews = { count, average, source: url, origin: "Websiteangabe" };
          fact(
            "Bewertungen laut Website-Strukturdaten (nicht unabhängig geprüft)",
            `${count ?? "Unbekannte Anzahl"} Bewertungen; Durchschnitt ${average ?? "unbekannt"}${average !== null ? "/5" : ""}`,
            "hinweis"
          );
        }
      }
    }
    if (
      imprint &&
      types.includes("Person") &&
      typeof node.jobTitle === "string" &&
      legalRole.test(node.jobTitle)
    ) {
      const candidate = validName(node.name);
      const lines = fullText.split("\n");
      const visibleName =
        candidate &&
        lines.some(
          (line, index) =>
            line.includes(candidate) &&
            !lines
              .slice(Math.max(0, index - 3), index + 1)
              .some(value => attribution.test(value))
        );
      // A standalone embedded Person may be an agency owner. Require the name
      // to occur in visible imprint content as well as a structured legal role.
      if (candidate && visibleName) {
        decisionMakers.add(candidate);
        fact(
          "Öffentliche Entscheiderangabe (Impressum-Strukturdaten)",
          `${node.jobTitle}: ${candidate}`,
          "hinweis"
        );
      }
    }
  }

  const origin = new URL(url).origin;
  const links = new Set<string>();
  $("a[href]").each((_index, node) => {
    const href = $(node).attr("href") ?? "";
    if (!href || href.startsWith("#")) return;
    let resolved: URL;
    try {
      resolved = new URL(href, url);
    } catch {
      return;
    }
    let normalized: string;
    try {
      normalized = normalizePublicWebsite(resolved.href);
    } catch {
      return;
    }
    const target = new URL(normalized);
    const label = clean($(node).text(), 150);
    if (
      target.origin === origin &&
      target.pathname !== new URL(url).pathname &&
      /(?:team|über[ -]?uns|ueber[ -]?uns|mitarbeiter|impressum|imprint|leistungen|behandlung|therapieangebot|karriere|jobs|stellen|kontakt|standorte)/i.test(
        `${target.pathname} ${label}`
      ) &&
      !/\.(?:pdf|jpe?g|png|gif|webp|zip|docx?|mp4|svg|xml|json)$/i.test(
        target.pathname
      ) &&
      !/(?:logout|login|wp-admin|wp-json|admin|delete|unsubscribe)/i.test(
        target.pathname
      )
    )
      links.add(normalized);
    const host = target.hostname;
    const google =
      /^(?:[a-z\d-]+\.)*google\.(?:com|de|at|ch)$/i.test(host) &&
      /(?:maps|review|local\/writereview)/i.test(`${target.pathname} ${host}`);
    if (google || host === "maps.app.goo.gl" || host === "g.page") {
      // Preserve only public location identifiers, never arbitrary tracking/query data.
      for (const key of [
        "q",
        "cid",
        "place_id",
        "query",
        "query_place_id",
        "api",
      ]) {
        const value = resolved.searchParams.get(key);
        if (value && value.length <= 300) target.searchParams.set(key, value);
      }
      fact(
        "Öffentlicher Google-Maps-/Bewertungslink (keine Rankingmessung)",
        target.href
      );
    }
  });
  return {
    url,
    title,
    text,
    facts,
    services: Array.from(services),
    decisionMakers: Array.from(decisionMakers),
    teamObserved,
    reviews,
    links: Array.from(links),
    notes,
  };
}

/** At most the homepage plus four meaningful same-origin links found on it. */
export async function crawlPracticeWebsite(
  input: string
): Promise<WebsiteAnalysis> {
  const supplied = normalizePublicWebsite(input);
  const homepage = new URL("/", supplied).href;
  const deadline = Date.now() + TOTAL_MS;
  const analysis: WebsiteAnalysis = {
    website: homepage,
    pages: [],
    facts: [],
    services: [],
    decisionMakers: [],
    teamObserved: null,
    reviews: null,
    visibility: { ...VISIBILITY },
    notes: [
      "Website-Präsenz, Seitentitel und Metadaten belegen keine lokale Google-Platzierung oder KI-Sichtbarkeit.",
      "Alle Angaben stammen aus öffentlichen Website-Inhalten; Aktualität, Team-Kopfzahl und FTE sind nicht unabhängig verifiziert.",
    ],
  };
  if (supplied !== homepage)
    analysis.notes.push(
      "Die Analyse startet auf der Startseite; übermittelte Unterpfade und URL-Parameter werden nicht als zusätzliche Crawlziele verwendet."
    );
  const queue = [homepage];
  const visited = new Set<string>();
  const counts = new Set<number>();
  let homeOrigin: string | undefined;
  for (let index = 0; index < queue.length && index < MAX_PAGES; index++) {
    const target = queue[index];
    if (visited.has(target)) continue;
    if (Date.now() >= deadline) {
      analysis.notes.push(
        "Gesamtzeitlimit erreicht; bereits geladene Seiten bleiben auswertbar."
      );
      break;
    }
    visited.add(target);
    try {
      const page = await fetchPage(target, deadline, homeOrigin);
      if (index > 0 && visited.has(page.url) && page.url !== target) continue;
      visited.add(page.url);
      const parsed = parsePracticePage(page.html, page.url);
      if (!parsed.text && !parsed.title && !parsed.facts.length)
        throw new Error(
          "Die Seite enthält keine auswertbaren öffentlichen Inhalte."
        );
      if (index === 0) {
        analysis.website = page.url;
        homeOrigin = new URL(page.url).origin;
        // No path guesses, no recursive expansion, no links from failed pages.
        queue.push(
          ...parsed.links
            .filter(link => !visited.has(link))
            .slice(0, MAX_PAGES - 1)
        );
      }
      analysis.pages.push({ url: page.url, title: parsed.title });
      analysis.facts.push(...parsed.facts);
      analysis.services.push(...parsed.services);
      analysis.decisionMakers.push(...parsed.decisionMakers);
      if (parsed.teamObserved !== null) counts.add(parsed.teamObserved);
      if (!analysis.reviews && parsed.reviews)
        analysis.reviews = parsed.reviews;
      analysis.notes.push(...parsed.notes);
    } catch (error) {
      const message =
        error instanceof Error &&
        /^(?:Die |Private |Nur |Bitte |Zeitlimit|Das Gesamtzeitlimit)/.test(
          error.message
        )
          ? error.message
          : "Die Seite konnte nicht sicher geladen werden (DNS-, Verbindungs- oder Zertifikatfehler).";
      analysis.notes.push(`Nicht ausgewertet: ${target} – ${message}`);
    }
  }
  if (!analysis.pages.length)
    throw new Error(
      `Die Website konnte nicht sicher ausgewertet werden. ${analysis.notes.at(-1) ?? "Bitte prüfe die Adresse und versuche es erneut."}`
    );
  analysis.services = Array.from(new Set(analysis.services));
  analysis.decisionMakers = Array.from(new Set(analysis.decisionMakers));
  analysis.facts = analysis.facts.filter(
    (item, index, all) =>
      all.findIndex(
        other =>
          other.label === item.label &&
          other.value === item.value &&
          other.source === item.source
      ) === index
  );
  if (counts.size === 1) analysis.teamObserved = Array.from(counts)[0];
  if (counts.size > 1)
    analysis.notes.push(
      "Widersprüchliche explizite Team-Kopfzahlen auf der Website; keine verlässliche Gesamtzahl übernommen."
    );
  if (!analysis.decisionMakers.length)
    analysis.notes.push(
      "Keine eindeutige öffentlich benannte Entscheiderangabe im ausgewerteten Impressum gefunden; keine Namen ergänzt oder aus Logos abgeleitet."
    );
  if (!analysis.reviews)
    analysis.notes.push(
      "Keine auswertbare Bewertungszahl bzw. kein belegter Durchschnitt in Website-Strukturdaten gefunden; keine Google-Bewertungen abgerufen."
    );
  return analysis;
}
