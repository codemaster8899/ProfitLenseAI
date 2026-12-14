import { BrowserRouter, Route, Routes } from "react-router-dom";

import { PreferencesSync } from "@/components/preferences";
import { Shell } from "@/components/shell";
import { AnalysisPage } from "@/pages/analysis";
import { AssessmentPage } from "@/pages/assessment";
import { DashboardPage } from "@/pages/dashboard";
import { DemoPage } from "@/pages/demo";
import { HistoryPage } from "@/pages/history";
import { LandingPage } from "@/pages/landing";
import { NotFoundPage } from "@/pages/not-found";
import { PrivacyPage } from "@/pages/privacy";

export default function App() {
  return (
    <BrowserRouter>
      <PreferencesSync />
      <Shell>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/assessment" element={<AssessmentPage />} />
          <Route path="/analysis" element={<AnalysisPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/demo" element={<DemoPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Shell>
    </BrowserRouter>
  );
}
