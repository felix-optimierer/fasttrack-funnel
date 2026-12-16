import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import {
  GROWTH_QUIZ_VISITOR_PATTERN,
  growthQuizPage,
  growthQuizPath,
  isGrowthQuizTrackingHost,
  type GrowthQuizPage,
} from "@shared/growthQuizTracking";

const STORAGE_KEY = "ft_growth_quiz_tab_id";

/** Independent of persistent funnel visitors, access tokens and all quiz answers. */
function getTabVisitorId(): string | null {
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    if (stored && GROWTH_QUIZ_VISITOR_PATTERN.test(stored)) return stored;
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    const id = `gq_${Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("")}`;
    window.sessionStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    // If anonymous tab storage is unavailable, do not substitute a persistent ID.
    return null;
  }
}

/** Changes only the public question slug; emits no answer, URL, referrer or event data. */
export function useGrowthQuizPageView(questionId: unknown): void {
  const [, navigate] = useLocation();
  const track = trpc.tracking.pageView.useMutation();
  const lastSentPage = useRef<GrowthQuizPage | null>(null);
  const visitorId = useRef<string | null>(null);

  useEffect(() => {
    const page = growthQuizPage(questionId);
    const path = growthQuizPath(questionId);
    if (!page || !path || typeof window === "undefined") return;

    if (window.location.pathname !== path || window.location.search || window.location.hash) {
      // Wouter replace keeps the current quiz component/state and avoids a history entry per question.
      navigate(path, { replace: true });
    }
    if (!isGrowthQuizTrackingHost(window.location.hostname) || lastSentPage.current === page) return;
    visitorId.current ??= getTabVisitorId();
    if (!visitorId.current) return;
    lastSentPage.current = page;
    track.mutate({ page, visitorId: visitorId.current });
    // Count each question change, including revisits; suppress only same-question rerenders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId, navigate]);
}
