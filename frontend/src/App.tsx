import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import { PreferencesSync } from "@/components/preferences";
import { Shell } from "@/components/shell";
import { LandingPage } from "@/pages/landing";

const AnalysisPage = lazy(() =>
  import("@/pages/analysis").then((module) => ({ default: module.AnalysisPage })),
);
const AssessmentPage = lazy(() =>
  import("@/pages/assessment").then((module) => ({ default: module.AssessmentPage })),
);
const DashboardPage = lazy(() =>
  import("@/pages/dashboard").then((module) => ({ default: module.DashboardPage })),
);
const DemoPage = lazy(() =>
  import("@/pages/demo").then((module) => ({ default: module.DemoPage })),
);
const HistoryPage = lazy(() =>
  import("@/pages/history").then((module) => ({ default: module.HistoryPage })),
);
const NotFoundPage = lazy(() =>
  import("@/pages/not-found").then((module) => ({ default: module.NotFoundPage })),
);
const OpportunitiesPage = lazy(() =>
  import("@/pages/opportunities").then((module) => ({ default: module.OpportunitiesPage })),
);
const PrivacyPage = lazy(() =>
  import("@/pages/privacy").then((module) => ({ default: module.PrivacyPage })),
);
const SimulatorPage = lazy(() =>
  import("@/pages/simulator").then((module) => ({ default: module.SimulatorPage })),
);
const ActionPlanPage = lazy(() =>
  import("@/pages/action-plan").then((module) => ({ default: module.ActionPlanPage })),
);
const ReportPage = lazy(() =>
  import("@/pages/report").then((module) => ({ default: module.ReportPage })),
);

export default function App() {
  return (
    <BrowserRouter>
      <PreferencesSync />
      <Shell>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/assessment" element={<AssessmentPage />} />
            <Route path="/analysis" element={<AnalysisPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/dashboard/opportunities" element={<OpportunitiesPage />} />
            <Route path="/dashboard/simulator" element={<SimulatorPage />} />
            <Route path="/dashboard/action-plan" element={<ActionPlanPage />} />
            <Route path="/dashboard/report" element={<ReportPage />} />
            <Route path="/demo" element={<DemoPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </Shell>
    </BrowserRouter>
  );
}
