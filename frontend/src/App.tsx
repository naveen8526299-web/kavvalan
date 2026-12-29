import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import { LanguageProvider } from './hooks/useLanguage';
import { ThemeProvider } from './hooks/useTheme';
import { SoundProvider } from './hooks/useSound';
import { CyberBackground } from './components/CyberBackground';
import { AppLayout } from './layouts/AppLayout';
import { LandingPage } from './pages/LandingPage';
import { CheckPaymentPage } from './pages/CheckPaymentPage';
import { TrustScanPage } from './pages/TrustScanPage';
import { QuickShieldPage } from './pages/QuickShieldPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { GuardianPage } from './pages/GuardianPage';
import { ThreatsPage } from './pages/ThreatsPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { ProfileHistoryPage } from './pages/ProfileHistoryPage';
import { AdminPage } from './pages/AdminPage';
import { LearnSafetyPage } from './pages/LearnSafetyPage';
import { AboutPage } from './pages/AboutPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <SoundProvider>
          <AuthProvider>
            <BrowserRouter>
              <CyberBackground />
              <AppLayout>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/check" element={<CheckPaymentPage initialTab="message" />} />
                  <Route path="/trust-scan" element={<TrustScanPage />} />
                  <Route path="/quick-shield" element={<QuickShieldPage />} />
                  <Route path="/share-target" element={<CheckPaymentPage initialTab="message" />} />
                  <Route path="/scan/message" element={<CheckPaymentPage initialTab="message" />} />
                  <Route path="/scan/url" element={<CheckPaymentPage initialTab="url" />} />
                  <Route path="/scan/qr" element={<CheckPaymentPage initialTab="qr" />} />
                  <Route path="/history" element={<ProfileHistoryPage />} />
                  <Route path="/profile" element={<ProfileHistoryPage />} />
                  <Route path="/guardian" element={<GuardianPage />} />
                  <Route path="/learn" element={<LearnSafetyPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/threats" element={<ThreatsPage />} />
                  <Route path="/campaigns" element={<CampaignsPage />} />
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="/admin" element={<AdminPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AppLayout>
            </BrowserRouter>
          </AuthProvider>
        </SoundProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
