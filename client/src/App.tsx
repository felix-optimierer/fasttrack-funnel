import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, useLocation } from "wouter";
import { useEffect, lazy, Suspense } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

// Critical path: eagerly loaded (funnel pages users land on from ads)
import Home from "./pages/Home";
import ExitPlan from "./pages/ExitPlan";
import KiReport from "./pages/KiReport";
import Traumwebseite from "./pages/Traumwebseite";
import NotFound from "./pages/NotFound";

// Non-critical: lazy-loaded (admin, termin, testoptimierer)
const Anleitung = lazy(() => import("./pages/Anleitung"));
const WebseiteTermin = lazy(() => import("./pages/WebseiteTermin"));
const KiReportTermin = lazy(() => import("./pages/KiReportTermin"));
const ExitPlanTermin = lazy(() => import("./pages/ExitPlanTermin"));
const DankeTermin = lazy(() => import("./pages/DankeTermin"));
const DankeKiReport = lazy(() => import("./pages/DankeKiReport"));
const DankeExitPlan = lazy(() => import("./pages/DankeExitPlan"));
const Selbstzahler = lazy(() => import("./pages/Selbstzahler"));
const DankeSelbstzahler = lazy(() => import("./pages/DankeSelbstzahler"));
const PraxisWachstumsplan = lazy(() => import("./pages/PraxisWachstumsplan"));
const PraxisWachstumsplanStart = lazy(() => import("./pages/PraxisWachstumsplanStart"));
const DankePraxisWachstumsplan = lazy(() => import("./pages/DankePraxisWachstumsplan"));
const PraxisWachstumsplanErgebnis = lazy(() => import("./pages/PraxisWachstumsplanErgebnis"));
const Termin = lazy(() => import("./pages/Termin"));
const Admin = lazy(() => import("./pages/Admin"));
const Testoptimierer = lazy(() => import("./pages/Testoptimierer"));
const TestoptimiererScorecard = lazy(() => import("./pages/TestoptimiererScorecard"));
const TestoptimiererEinstellungen = lazy(() => import("./pages/TestoptimiererEinstellungen"));
const TestoptimiererProjekt = lazy(() => import("./pages/TestoptimiererProjekt"));
const TestoptimiererNeuerTest = lazy(() => import("./pages/TestoptimiererNeuerTest"));
const TestoptimiererNeuesProjekt = lazy(() => import("./pages/TestoptimiererNeuesProjekt"));
const Impressum = lazy(() => import("./pages/Impressum"));
const Datenschutz = lazy(() => import("./pages/Datenschutz"));

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);
  return null;
}

function SyncSeoLegalNavigation() {
  const [location] = useLocation();
  useEffect(() => {
    const nav = document.querySelector<HTMLElement>(".seo-legal-nav");
    if (nav) nav.hidden = !["/", "/impressum", "/datenschutz"].includes(location);
    const growth = document.querySelector<HTMLElement>(".seo-growth-content");
    if (growth) growth.hidden = true;
  }, [location]);
  return null;
}

// Minimal loading fallback (same bg as app to avoid flash)
function LazyFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent" />
    </div>
  );
}

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <>
      <ScrollToTop />
      <SyncSeoLegalNavigation />
      <Suspense fallback={<LazyFallback />}>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/anleitung" component={Anleitung} />
          <Route path="/webseite-termin" component={WebseiteTermin} />
          <Route path="/ki-report-termin" component={KiReportTermin} />
          <Route path="/exit-plan-termin" component={ExitPlanTermin} />
          <Route path="/danke-termin" component={DankeTermin} />
          <Route path="/danke-ki-report" component={DankeKiReport} />
          <Route path="/danke-exit-plan" component={DankeExitPlan} />
          <Route path="/danke-selbstzahler" component={DankeSelbstzahler} />
          <Route path="/selbstzahler" component={Selbstzahler} />
          <Route path="/praxis-wachstumsplan" component={PraxisWachstumsplan} />
          <Route key="growth-quiz" path="/praxis-wachstumsplan/start/:question" component={PraxisWachstumsplanStart} />
          <Route key="growth-quiz" path="/praxis-wachstumsplan/start" component={PraxisWachstumsplanStart} />
          <Route path="/praxis-wachstumsplan/ergebnis" component={PraxisWachstumsplanErgebnis} />
          <Route path="/danke-praxis-wachstumsplan" component={DankePraxisWachstumsplan} />
          <Route path="/termin" component={Termin} />
          <Route path="/admin" component={Admin} />
          <Route path="/exit-plan" component={ExitPlan} />
          <Route path="/ki-report" component={KiReport} />
          <Route path="/traumwebseite" component={Traumwebseite} />
          <Route path="/testoptimierer" component={Testoptimierer} />
          <Route path="/testoptimierer/scorecard" component={TestoptimiererScorecard} />
          <Route path="/testoptimierer/einstellungen" component={TestoptimiererEinstellungen} />
          <Route path="/testoptimierer/neu" component={TestoptimiererNeuesProjekt} />
          <Route path="/testoptimierer/projekt/:id" component={TestoptimiererProjekt} />
          <Route path="/testoptimierer/projekt/:id/neuer-test" component={TestoptimiererNeuerTest} />
          <Route path="/impressum" component={Impressum} />
          <Route path="/datenschutz" component={Datenschutz} />
          <Route component={NotFound} />
        </Switch>
      </Suspense>
    </>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster position="top-center" richColors />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
