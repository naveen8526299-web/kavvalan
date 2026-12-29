import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  ChevronDown,
  History,
  Home,
  Info,
  Languages,
  Lock,
  LogOut,
  Menu,
  Moon,
  SearchCheck,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { useTheme } from '../hooks/useTheme';
import { useSound } from '../hooks/useSound';

const LANG_LABEL = { en: 'EN', ta: 'தமிழ்', tanglish: 'Tng' };

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound, play } = useSound();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const isHome = location.pathname === '/';

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setFeaturesOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const featureLinks = [
    { to: '/trust-scan', label: 'Trust Scan 2.0', desc: '6 independent merchant & QR checks', icon: Shield },
    { to: '/check', label: 'Check Payment', desc: 'Message, URL, UPI ID & QR scanner', icon: SearchCheck },
    { to: '/quick-shield', label: 'Quick Shield', desc: 'Share Target, Clipboard & PWA', icon: Zap },
    { to: '/guardian', label: 'Family Guardian', desc: 'Trusted contacts & simulated alerts', icon: Users },
    { to: '/learn', label: 'Safety Academy', desc: '9 Tamil & English scam lessons', icon: BookOpen },
    { to: '/threats', label: 'Threat Intel', desc: 'Reports & simulated hash registry', icon: ShieldCheck },
    { to: '/campaigns', label: 'Campaigns', desc: 'TF-IDF similarity matching', icon: Activity },
    { to: '/history', label: 'Scan History', desc: 'Saved scans & preferences', icon: History },
  ];

  const mobileNav = [
    { to: '/', label: t('navHome'), icon: Home },
    ...featureLinks.map((f) => ({ to: f.to, label: f.label, icon: f.icon })),
    { to: '/about', label: t('navAbout'), icon: Info },
    { to: '/privacy', label: t('navPrivacy'), icon: Lock },
    { to: '/settings', label: t('navSettings'), icon: Settings },
    ...(user?.role === 'admin' ? [{ to: '/admin', label: t('navAdmin'), icon: ShieldCheck }] : []),
  ];

  const handleLogout = () => {
    play('click');
    logout();
    navigate('/');
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col text-[var(--k-text)]">
      {/* Premium Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-[var(--k-border)] bg-[var(--k-surface)]/88 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => { play('click'); setMobileOpen(true); }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--k-border)] text-[var(--k-text)] xl:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link to="/" onClick={() => play('click')} className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#10233F] to-[#087E83] dark:from-[#163B2D] dark:to-[#7B1E3A] text-[#65D4C8] dark:text-[#E2D4FB] shadow-sm">
                <Shield className="h-5 w-5" />
              </div>
              <span className="font-['Manrope'] text-base font-extrabold tracking-tight text-[var(--k-text)]">
                KAAVAL <span className="lang-tamil hidden text-sm font-semibold text-[#087E83] dark:text-[#65D4C8] md:inline">காவல்</span>
              </span>
            </Link>

            <nav aria-label="Main navigation" className="ml-4 hidden items-center gap-1 xl:flex">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                    isActive ? 'bg-[#087E83]/10 text-[#087E83] dark:text-[#65D4C8]' : 'text-[var(--k-text-muted)] hover:text-[var(--k-text)]'
                  }`
                }
              >
                Home
              </NavLink>

              {/* Smooth Features Dropdown */}
              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  aria-expanded={featuresOpen}
                  onClick={() => { play('click'); setFeaturesOpen((v) => !v); }}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--k-text-muted)] hover:text-[var(--k-text)]"
                >
                  Features <ChevronDown className={`h-3.5 w-3.5 transition-transform ${featuresOpen ? 'rotate-180' : ''}`} />
                </button>
                {featuresOpen && (
                  <div className="k-card k-fade-up absolute left-0 top-12 w-[520px] grid grid-cols-2 gap-1.5 p-2.5 shadow-2xl">
                    {featureLinks.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => { play('click'); setFeaturesOpen(false); }}
                          className="flex items-start gap-2.5 rounded-xl p-2.5 hover:bg-[var(--k-surface-muted)] transition"
                        >
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#087E83]/10 text-[#087E83]">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-[var(--k-text)]">{item.label}</p>
                            <p className="text-[11px] text-[var(--k-text-muted)]">{item.desc}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              <a href="/#how-it-works" className="rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--k-text-muted)] hover:text-[var(--k-text)]">How it Works</a>
              <a href="/#security" className="rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--k-text-muted)] hover:text-[var(--k-text)]">Security</a>
              <Link to="/about" className="rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--k-text-muted)] hover:text-[var(--k-text)]">About</Link>
              <a href="/#contact" className="rounded-lg px-3 py-2 text-[13px] font-medium text-[var(--k-text-muted)] hover:text-[var(--k-text)]">Contact</a>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Optional Sound Control (OFF by default; moved to drawer on narrow mobile < sm) */}
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute interface sounds' : 'Enable interface sounds'}
              title={soundEnabled ? 'Sound ON (click to mute)' : 'Sound OFF (click to enable)'}
              className={`hidden sm:flex h-10 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition ${
                soundEnabled
                  ? 'border-[#087E83]/50 bg-[#087E83]/10 text-[#087E83] dark:text-[#65D4C8]'
                  : 'border-[var(--k-border)] text-[var(--k-text-muted)] hover:text-[var(--k-text)]'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="hidden md:inline text-[11px]">{soundEnabled ? 'Sound' : 'Muted'}</span>
            </button>

            {/* 3-way Language Switcher */}
            <div role="group" aria-label="Language selector" className="hidden items-center rounded-xl border border-[var(--k-border)] bg-[var(--k-surface-muted)] p-0.5 lg:flex">
              {(['en', 'ta', 'tanglish'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => { play('click'); setLang(code); }}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    lang === code ? 'bg-[var(--k-surface)] text-[#087E83] shadow-sm dark:text-[#65D4C8]' : 'text-[var(--k-text-muted)]'
                  }`}
                >
                  {LANG_LABEL[code]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { play('click'); setLang(lang === 'en' ? 'ta' : lang === 'ta' ? 'tanglish' : 'en'); }}
              aria-label="Cycle language"
              className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--k-border)] px-2.5 text-xs font-semibold lg:hidden"
            >
              <Languages className="h-3.5 w-3.5 text-[#087E83]" />
              {LANG_LABEL[lang]}
            </button>

            <button
              type="button"
              onClick={() => { play('click'); toggleTheme(); }}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--k-border)] text-[var(--k-text-muted)] hover:border-[#087E83] hover:text-[#087E83]"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <Link
              to="/trust-scan"
              onClick={() => play('click')}
              className="k-btn-primary hidden items-center px-4 text-xs sm:inline-flex whitespace-nowrap"
            >
              Get Started
            </Link>

            {user ? (
              <Link to="/dashboard" className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-xl border border-[var(--k-border)] bg-[var(--k-surface-muted)] px-3 text-xs font-semibold">
                {user.full_name.split(' ')[0]}
              </Link>
            ) : (
              <Link to="/auth" className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-xl border border-[var(--k-border)] px-3 text-xs font-semibold hover:border-[#087E83]">
                {t('signIn')}
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <div className="fixed inset-0 bg-[#091426]/55 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="fixed inset-y-0 left-0 flex w-72 flex-col border-r border-[var(--k-border)] bg-[var(--k-surface)] p-4 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--k-border)] pb-3">
              <span className="font-['Manrope'] text-base font-extrabold">
                KAAVAL <span className="lang-tamil text-sm font-semibold text-[#087E83]">காவல்</span>
              </span>
              <button type="button" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--k-border)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto">
              {mobileNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium ${
                        isActive ? 'bg-[#087E83]/12 text-[#087E83] dark:text-[#65D4C8]' : 'text-[var(--k-text-muted)] hover:bg-[var(--k-surface-muted)]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={toggleSound}
              className={`mt-3 flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 text-xs font-semibold ${
                soundEnabled
                  ? 'border-[#087E83]/50 bg-[#087E83]/10 text-[#087E83] dark:text-[#65D4C8]'
                  : 'border-[var(--k-border)] text-[var(--k-text-muted)]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                Interface Sound
              </span>
              <span>{soundEnabled ? 'ON' : 'OFF'}</span>
            </button>
            {user && (
              <button type="button" onClick={handleLogout} className="k-btn-secondary mt-3 flex w-full items-center justify-center gap-2 text-xs text-[#D94E58]">
                <LogOut className="h-4 w-4" /> {t('signOut')}
              </button>
            )}
          </div>
        </div>
      )}

      <main className={isHome ? 'flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-9'}>
        {children}
      </main>

      {/* Full Multi-Column Footer */}
      <footer className="border-t border-[var(--k-border)] bg-[var(--k-surface)]/92 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-6 py-12">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4 border-b border-[var(--k-border)] pb-8">
            <div className="space-y-3 md:col-span-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#10233F] to-[#087E83] text-[#65D4C8]">
                  <Shield className="h-4 w-4" />
                </div>
                <span className="font-['Manrope'] text-base font-extrabold">KAAVAL <span className="lang-tamil text-[#087E83]">காவல்</span></span>
              </div>
              <p className="max-w-md text-xs leading-relaxed text-[var(--k-text-muted)]">
                <strong>Before you pay, ask Kaaval.</strong> Protection, trust, intelligence, and safety — designed for elderly users, Tamil-speaking households, and everyday digital payment citizens.
              </p>
            </div>
            <div className="space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider text-[var(--k-text)]">Product</p>
              <div className="flex flex-col gap-1.5 text-[var(--k-text-muted)]">
                <Link to="/trust-scan" className="hover:text-[#087E83]">Trust Scan</Link>
                <Link to="/check" className="hover:text-[#087E83]">Check Payment</Link>
                <Link to="/quick-shield" className="hover:text-[#087E83]">Quick Shield</Link>
                <Link to="/guardian" className="hover:text-[#087E83]">Family Guardian</Link>
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider text-[var(--k-text)]">Resources</p>
              <div className="flex flex-col gap-1.5 text-[var(--k-text-muted)]">
                <Link to="/learn" className="hover:text-[#087E83]">Safety Academy</Link>
                <Link to="/privacy" className="hover:text-[#087E83]">Privacy &amp; Security</Link>
                <Link to="/about" className="hover:text-[#087E83]">About KAAVAL</Link>
                <Link to="/settings" className="hover:text-[#087E83]">Settings &amp; Accessibility</Link>
              </div>
            </div>
          </div>
          <p className="mt-5 text-[11px] leading-relaxed text-[var(--k-text-muted)]">
            {t('disclaimerShort')} Not government-approved, bank-certified, or 100% fraud-proof.
          </p>
        </div>
      </footer>
    </div>
  );
}
