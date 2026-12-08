import React, { useState, useEffect } from 'react';
import { FileText, LayoutDashboard, BarChart3, Download, Sparkles, ShieldCheck, DownloadCloud } from 'lucide-react';

interface NavbarProps {
  activeTab: 'dashboard' | 'invoices' | 'analytics' | 'export';
  setActiveTab: (tab: 'dashboard' | 'invoices' | 'analytics' | 'export') => void;
  invoiceCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, invoiceCount }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    window.addEventListener('appinstalled', () => {
      setIsInstallable(false);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      alert('To install this app, open your browser menu (Chrome / Safari / Edge) and select "Install app" or "Add to Home Screen".');
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstallable(false);
      setDeferredPrompt(null);
    }
  };

  return (
    <header className="bg-slate-900 text-white shadow-lg sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab('dashboard')}>
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-500/30">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm sm:text-lg font-bold tracking-tight">Invoice Processing Tool (IPT)</h1>
              <p className="text-[10px] sm:text-xs text-indigo-300">Indian GST OCR & ERP Export Engine</p>
            </div>
          </div>

          <nav className="hidden md:flex items-center space-x-1">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'dashboard' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => setActiveTab('invoices')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all relative ${
                activeTab === 'invoices' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Invoices & OCR</span>
              {invoiceCount > 0 && (
                <span className="ml-1.5 px-2 py-0.5 text-xs bg-indigo-500 text-white rounded-full font-bold">
                  {invoiceCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('analytics')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'analytics' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>GST Analytics</span>
            </button>

            <button
              onClick={() => setActiveTab('export')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'export' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Download className="w-4 h-4" />
              <span>ERP Exports</span>
            </button>
          </nav>

          <div className="flex items-center space-x-3">
            <span className="hidden xl:inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <ShieldCheck className="w-3.5 h-3.5 mr-1.5" /> GSTIN Verified
            </span>

            <button
              onClick={handleInstallClick}
              className="inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/30 transition-all transform hover:-translate-y-0.5"
              title="Install App as PWA on Desktop or Mobile"
            >
              <DownloadCloud className="w-4 h-4 mr-1.5" />
              <span>Install App</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet nav */}
      <div className="md:hidden flex border-t border-slate-800 bg-slate-950 px-2 py-2 overflow-x-auto space-x-2">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap ${
            activeTab === 'dashboard' ? 'bg-indigo-600 text-white' : 'text-slate-300'
          }`}
        >
          Dashboard
        </button>
        <button
          onClick={() => setActiveTab('invoices')}
          className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap ${
            activeTab === 'invoices' ? 'bg-indigo-600 text-white' : 'text-slate-300'
          }`}
        >
          Invoices ({invoiceCount})
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap ${
            activeTab === 'analytics' ? 'bg-indigo-600 text-white' : 'text-slate-300'
          }`}
        >
          Analytics
        </button>
        <button
          onClick={() => setActiveTab('export')}
          className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap ${
            activeTab === 'export' ? 'bg-indigo-600 text-white' : 'text-slate-300'
          }`}
        >
          ERP Exports
        </button>
      </div>
    </header>
  );
};
