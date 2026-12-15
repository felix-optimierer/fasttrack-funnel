import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import {
  growthAnswersSchema,
  growthContactSchema,
  growthTrackingSchema,
  type GrowthAnswers,
  type GrowthContact,
  type GrowthSession,
  type GrowthStatus,
  type GrowthTracking,
} from "@shared/wachstumsplan";

const SESSION_KEY = "physiofreiheit:growth:session:v1";
const DRAFT_KEY = "physiofreiheit:growth:draft:v1";
const TRACKING_KEY = "physiofreiheit:growth:tracking:v1";
export type GrowthDraft = {
  answers: Partial<GrowthAnswers>;
  contact: {
    name: string;
    email: string;
    phone: string;
    whatsappConsent: boolean;
    followupConsent: boolean;
  };
  step: number;
  sessionWebsite?: string;
};
let memorySession: GrowthSession | null = null;
let memoryDraft: GrowthDraft | null = null;

function readStored(key: string): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
function store(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    /* In-memory fallback stays in this tab only. */
    return false;
  }
}
function isSession(value: unknown): value is GrowthSession {
  if (!value || typeof value !== "object") return false;
  const v = value as GrowthSession;
  return (
    typeof v.id === "string" &&
    /^[a-zA-Z0-9_-]{1,160}$/.test(v.id) &&
    typeof v.accessToken === "string" &&
    /^[a-zA-Z0-9._~-]{16,512}$/.test(v.accessToken)
  );
}
export function readGrowthSession(): GrowthSession | null {
  const saved = readStored(SESSION_KEY);
  return isSession(saved) ? saved : memorySession;
}
export function saveGrowthSession(session: GrowthSession | null) {
  memorySession = session;
  if (session) return store(SESSION_KEY, session);
  else {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* unavailable */
    }
    return true;
  }
}
export function readGrowthDraft(): GrowthDraft | null {
  const saved = readStored(DRAFT_KEY) as GrowthDraft | null;
  if (
    saved &&
    typeof saved === "object" &&
    saved.answers &&
    saved.contact &&
    typeof saved.step === "number"
  )
    return saved;
  return memoryDraft;
}
export function saveGrowthDraft(draft: GrowthDraft) {
  memoryDraft = draft;
  store(DRAFT_KEY, draft);
}
export function clearGrowthDraft() {
  memoryDraft = null;
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* unavailable */
  }
}

/** Consume credentials before rendering any page-level tracking or outgoing links. */
export function consumePrivateGrowthLink(): GrowthSession | null {
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const hasCredentials = fragment.has("id") || fragment.has("token");
  if (!hasCredentials) {
    if (window.location.search)
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname
      );
    return readGrowthSession();
  }
  const candidate = {
    id: fragment.get("id"),
    accessToken: fragment.get("token"),
  };
  let persisted = true;
  if (isSession(candidate)) {
    const previous = readGrowthSession();
    if (previous?.id !== candidate.id) clearGrowthDraft();
    persisted = saveGrowthSession(candidate);
  } else saveGrowthSession(null);
  window.history.replaceState(
    window.history.state,
    "",
    window.location.pathname +
      (!persisted && isSession(candidate)
        ? `#id=${candidate.id}&token=${candidate.accessToken}`
        : "")
  );
  return isSession(candidate) ? candidate : null;
}

/** Only campaign fields; never pageUrl, fragments, contact details or practice answers. */
export function captureGrowthTracking(): GrowthTracking {
  const saved = growthTrackingSchema.safeParse(readStored(TRACKING_KEY));
  const values: GrowthTracking = saved.success ? saved.data : {};
  const params = new URLSearchParams(window.location.search);
  const keys = {
    utm_source: "utmSource",
    utm_medium: "utmMedium",
    utm_campaign: "utmCampaign",
    utm_term: "utmTerm",
    utm_content: "utmContent",
    fbclid: "fbclid",
  } as const;
  for (const [param, field] of Object.entries(keys)) {
    const value = params.get(param);
    if (
      value &&
      value.length <= (field === "fbclid" ? 512 : 255) &&
      !/[@#]|(?:\+?\d[\s()-]*){9,}/.test(value)
    )
      values[field] = value;
  }
  try {
    const ref = new URL(document.referrer);
    if (ref.origin !== window.location.origin) values.referrer = ref.origin;
  } catch {
    /* no external referrer */
  }
  const parsed = growthTrackingSchema.safeParse(values);
  const tracking = parsed.success ? parsed.data : {};
  store(TRACKING_KEY, tracking);
  return tracking;
}

export class GrowthApiError extends Error {
  constructor(
    public readonly code: number,
    public readonly uncertain = false
  ) {
    super(
      code === 401 || code === 403 || code === 404 || code === 410
        ? "Dieser private Zugang ist nicht verfügbar oder abgelaufen. Bitte öffne deinen ursprünglichen Planlink."
        : code === 429
          ? "Es sind gerade zu viele Anfragen eingegangen. Warte bitte einen Moment und versuche es erneut."
          : code === 400 || code === 422
            ? "Bitte prüfe deine Angaben. Die Anfrage konnte so nicht verarbeitet werden."
            : "Die Verbindung konnte nicht bestätigt werden. Deine Angaben bleiben in diesem Tab erhalten."
    );
  }
}
export async function growthRequest<T>(
  path: string,
  session?: GrowthSession | null,
  body?: unknown
): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(`/api/wachstumsplan${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(session ? { Authorization: `Bearer ${session.accessToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      credentials: "same-origin",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    if (!response.ok)
      throw new GrowthApiError(
        response.status,
        body !== undefined && response.status >= 500
      );
    try {
      return (await response.json()) as T;
    } catch {
      throw new GrowthApiError(0, body !== undefined);
    }
  } catch (error) {
    if (error instanceof GrowthApiError) throw error;
    throw new GrowthApiError(0, body !== undefined);
  } finally {
    window.clearTimeout(timeout);
  }
}
export function friendlyGrowthError(error: unknown): string {
  return error instanceof GrowthApiError
    ? error.message
    : "Etwas hat nicht funktioniert. Bitte versuche es erneut. Deine Angaben bleiben erhalten.";
}
export async function startGrowthSession(
  website: string
): Promise<GrowthSession> {
  const session = await growthRequest<unknown>("/start", null, { website });
  if (!isSession(session)) throw new GrowthApiError(0, true);
  return session;
}
export function normalizeGrowthWebsite(value: string): string | null {
  try {
    const url = new URL(
      /^https?:\/\//i.test(value.trim())
        ? value.trim()
        : `https://${value.trim()}`
    );
    if (
      !["http:", "https:"].includes(url.protocol) ||
      !url.hostname.includes(".") ||
      url.username ||
      url.password ||
      url.port ||
      url.hash
    )
      return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}
export function safeExternalUrl(
  value: string | undefined | null
): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
export function safeWhatsAppUrl(
  value: string | undefined | null
): string | null {
  const safe = safeExternalUrl(value);
  if (!safe) return null;
  const url = new URL(safe);
  return url.protocol === "https:" &&
    [
      "wa.me",
      "api.whatsapp.com",
      "web.whatsapp.com",
      "www.whatsapp.com",
      "whatsapp.com",
    ].includes(url.hostname)
    ? safe
    : null;
}
export function validateGrowthContact(contact: GrowthDraft["contact"]): {
  contact: GrowthContact | null;
  errors: Record<string, string>;
} {
  const parsed = growthContactSchema.safeParse(contact);
  const errors: Record<string, string> = {};
  if (!parsed.success)
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0]);
      errors[field] =
        field === "name"
          ? "Bitte gib deinen vollständigen Namen an."
          : field === "email"
            ? "Bitte gib eine gültige E-Mail-Adresse an."
            : field === "whatsappConsent"
              ? "Bitte bestätige die Verwendung deiner Nummer ausschließlich für den angeforderten Planversand."
              : "Bitte gib eine gültige WhatsApp-Nummer an.";
    }
  const phone = parsePhoneNumberFromString(contact.phone, "DE");
  if (!phone?.isValid())
    errors.phone =
      "Bitte gib eine gültige Telefonnummer mit Ländervorwahl an, zum Beispiel +49 …";
  return {
    contact:
      parsed.success && phone?.isValid()
        ? { ...parsed.data, phone: phone.number }
        : null,
    errors,
  };
}
export function validateGrowthAnswers(answers: Partial<GrowthAnswers>) {
  return growthAnswersSchema.safeParse(answers);
}
export function isGrowthStatus(
  value: unknown,
  session: GrowthSession
): value is GrowthStatus {
  if (!value || typeof value !== "object") return false;
  const v = value as GrowthStatus;
  return (
    v.id === session.id &&
    ["pending", "running", "ready", "failed"].includes(v.crawlStatus) &&
    ["draft", "generating", "ready", "failed"].includes(v.planStatus) &&
    [
      "not_requested",
      "not_configured",
      "pending",
      "accepted",
      "delivered",
      "failed",
      "uncertain",
    ].includes(v.deliveryStatus)
  );
}
export async function getGrowthStatus(
  session: GrowthSession
): Promise<GrowthStatus> {
  const status = await growthRequest<unknown>(
    `/${encodeURIComponent(session.id)}/status`,
    session
  );
  if (!isGrowthStatus(status, session)) throw new GrowthApiError(0);
  return status;
}

/** One in-flight read per hook; stale responses cannot replace a newer website's session. */
export function useGrowthStatus(session: GrowthSession | null) {
  const [status, setStatus] = useState<GrowthStatus | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const current = useRef(session);
  current.current = session;
  const generation = useRef(0);
  const busy = useRef(false);
  const refresh = useCallback(async (): Promise<GrowthStatus | null> => {
    if (!session || busy.current) return null;
    const version = generation.current;
    busy.current = true;
    setRefreshing(true);
    try {
      const next = await getGrowthStatus(session);
      if (
        version === generation.current &&
        current.current?.id === session.id &&
        current.current?.accessToken === session.accessToken
      ) {
        setStatus(next);
        setError("");
        return next;
      }
    } catch (err) {
      if (version === generation.current) setError(friendlyGrowthError(err));
    } finally {
      if (version === generation.current) {
        busy.current = false;
        setRefreshing(false);
      }
    }
    return null;
  }, [session?.id, session?.accessToken]);
  useEffect(() => {
    generation.current++;
    busy.current = false;
    setStatus(null);
    setError("");
    setRefreshing(false);
    if (!session) return;
    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, 6000);
    return () => {
      generation.current++;
      window.clearInterval(timer);
    };
  }, [refresh]);
  return {
    status: status?.id === session?.id ? status : null,
    error,
    refreshing,
    refresh,
  };
}
export function usePrivateGrowthMeta() {
  useLayoutEffect(() => {
    const entries = [
      ["robots", "noindex, nofollow, noarchive"],
      ["referrer", "no-referrer"],
    ] as const;
    const previous = entries.map(([name, content]) => {
      let element = document.querySelector<HTMLMetaElement>(
        `meta[name="${name}"]`
      );
      const existed = Boolean(element);
      const old = element?.content;
      if (!element) {
        element = document.createElement("meta");
        element.name = name;
        document.head.appendChild(element);
      }
      element.content = content;
      return { element, existed, old };
    });
    return () => {
      for (const { element, existed, old } of previous) {
        if (existed) element.content = old || "";
        else element.remove();
      }
    };
  }, []);
}
export const GROWTH_BOOKING_URL = "/termin?quelle=praxis-wachstumsplan";
export const GROWTH_RESULT_URL = "/praxis-wachstumsplan/ergebnis";
export function growthDeliveryCopy(status: GrowthStatus["deliveryStatus"]) {
  switch (status) {
    case "delivered":
      return {
        title: "WhatsApp-Zustellung bestätigt",
        text: "Der Versanddienst hat die Zustellung deiner Plan-Nachricht bestätigt.",
      };
    case "accepted":
      return {
        title: "WhatsApp-Versand angenommen",
        text: "Der Versanddienst hat die Nachricht angenommen. Eine Zustellung ist noch nicht bestätigt.",
      };
    case "pending":
      return {
        title: "WhatsApp-Versand wird vorbereitet",
        text: "Die angeforderte Nachricht ist noch nicht als zugestellt bestätigt.",
      };
    case "not_configured":
      return {
        title: "Kein automatischer WhatsApp-Versand verfügbar",
        text: "Du kannst deinen fertigen Plan hier ansehen. Falls ein Chatbutton angezeigt wird, kannst du uns selbst über WhatsApp schreiben.",
      };
    case "uncertain":
      return {
        title: "Zustellung noch nicht eindeutig bestätigt",
        text: "Wir starten keinen erneuten Versand, damit du keine doppelte Nachricht erhältst. Du kannst deinen Plan hier lesen oder den direkten Chat nutzen.",
      };
    case "failed":
      return {
        title: "WhatsApp-Versand nicht erfolgreich",
        text: "Dein Plan bleibt hier verfügbar, sobald er fertig ist. Nutze den direkten Chat oder fordere unten eine erneute Verarbeitung an.",
      };
    default:
      return {
        title: "WhatsApp-Versand noch nicht angefordert",
        text: "Erst nach bestätigter Abgabe deiner Angaben kann der Plan erstellt und der Versand angefragt werden.",
      };
  }
}

/** Retain a private fragment only when this browser cannot persist the tab session. */
export function growthNavigationUrl(
  path: string,
  session: GrowthSession | null
) {
  return !session || saveGrowthSession(session)
    ? path
    : `${path}#id=${session.id}&token=${session.accessToken}`;
}
