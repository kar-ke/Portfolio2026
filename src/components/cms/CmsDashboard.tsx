import { memo, useEffect, useState } from 'react';
import { ArrowLeft, LayoutDashboard, Menu, X } from 'lucide-react';
import { PORTFOLIO_COPY } from '../../config/portfolio';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { CmsAnalyticsSection } from './CmsAnalyticsSection';

interface CmsDashboardProps {
  readonly onBackToPortfolio?: () => void;
}

export const CmsDashboard = memo(function CmsDashboard({
  onBackToPortfolio,
}: CmsDashboardProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `Dashboard — ${PORTFOLIO_COPY.brandName}`;
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEscapeKey(mobileSidebarOpen, () => setMobileSidebarOpen(false));

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-black/[0.06]">
        <div className="inline-flex items-center gap-2.5 min-w-0">
          <span className="text-[16px] font-bold tracking-[-0.03em] text-[#111111] whitespace-nowrap">
            {PORTFOLIO_COPY.brandName}
          </span>
          <span className="h-3.5 w-px bg-black/[0.12] shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] font-medium tracking-[0.08em] text-[#6E6E73] whitespace-nowrap">
            Analytics
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#6E6E73] hover:text-[#111111] hover:bg-black/[0.05] cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Primary Sidebar Navigation */}
      <nav aria-label="Dashboard navigation" className="flex-1 px-3 py-4 space-y-1">
        <button
          type="button"
          data-testid="cms-nav-dashboard"
          aria-current="page"
          onClick={() => setMobileSidebarOpen(false)}
          className="w-full flex items-center gap-3 h-10 px-3 rounded-xl text-[14px] font-medium tracking-[-0.01em] transition-colors cursor-pointer whitespace-nowrap bg-[#111111] text-white"
        >
          <LayoutDashboard
            className="w-[17px] h-[17px] shrink-0"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <span>Dashboard</span>
        </button>
      </nav>
    </div>
  );

  return (
    <div
      data-testid="cms-dashboard"
      className="min-h-screen w-full bg-[#FBFBFD] text-[#111111] flex selection:bg-black selection:text-white"
    >
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-[244px] lg:shrink-0 lg:flex-col bg-white border-r border-black/[0.07] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/25 backdrop-blur-[2px]"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] bg-white border-r border-black/[0.08] h-full shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar with Breadcrumb + Single Primary Return Link */}
        <header className="sticky top-0 z-20 h-16 bg-[#FBFBFD]/88 backdrop-blur-xl border-b border-black/[0.06] px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#52525B] hover:text-[#111111] hover:bg-black/[0.05] cursor-pointer shrink-0"
            >
              <Menu className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-[14px] min-w-0"
            >
              <span className="font-semibold text-[#111111] truncate">
                Dashboard
              </span>
            </nav>
          </div>

          <button
            type="button"
            data-testid="cms-back-to-portfolio-btn"
            onClick={() => {
              if (onBackToPortfolio) {
                onBackToPortfolio();
              } else {
                window.location.href = '/';
              }
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-black/[0.09] bg-white hover:bg-[#F5F5F7] text-[13px] font-medium text-[#111111] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to portfolio</span>
          </button>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8">
          <CmsAnalyticsSection />
        </main>
      </div>
    </div>
  );
});
