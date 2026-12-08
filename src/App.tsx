import React, { useState, useEffect } from 'react';
import { InvoiceData } from './types';
import { evaluateInvoiceItc } from './utils/itcCompliance';
import { validateInvoice } from './utils/validation';
import { Navbar } from './components/Navbar';
import { DashboardView } from './components/DashboardView';
import { InvoiceUploadView } from './components/InvoiceUploadView';
import { InvoiceTableModal } from './components/InvoiceTableModal';
import { AnalyticsView } from './components/AnalyticsView';
import { ErpExportView } from './components/ErpExportView';

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'invoices' | 'analytics' | 'export'>('dashboard');
  const [invoices, setInvoices] = useState<InvoiceData[]>(() => {
    try {
      const saved = localStorage.getItem('ipt_invoices');
      if (saved) {
        const parsed: InvoiceData[] = JSON.parse(saved);
        return parsed.map(inv => {
          if (inv.status === 'extracted' && inv.eligibleItcAmount === undefined) {
            const evaluated = evaluateInvoiceItc(inv, false);
            evaluated.validationWarnings = validateInvoice(evaluated);
            return evaluated;
          }
          return inv;
        });
      }
    } catch (e) {
      console.error('Failed to load invoices from localStorage', e);
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('ipt_invoices', JSON.stringify(invoices));
    } catch (e) {
      console.error('Failed to save invoices to localStorage', e);
    }
  }, [invoices]);

  const extractedCount = invoices.filter(inv => inv.status === 'extracted').length;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans text-slate-900 selection:bg-indigo-600 selection:text-white">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        invoiceCount={invoices.length}
      />

      <main className="flex-1 pb-16">
        {activeTab === 'dashboard' && (
          <DashboardView
            invoices={invoices.filter(i => i.status === 'extracted')}
            onNavigateToInvoices={() => setActiveTab('invoices')}
          />
        )}

        {activeTab === 'invoices' && (
          <div className="space-y-6">
            <InvoiceUploadView
              invoices={invoices}
              setInvoices={setInvoices}
              onExtractionComplete={() => setActiveTab('invoices')}
            />
            {invoices.length > 0 && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 mb-6">
                  <h3 className="text-lg font-bold text-slate-900 mb-2">Extracted Invoices & Management Table</h3>
                  <p className="text-sm text-slate-500">Review, edit, validate, and export your processed Indian invoices below.</p>
                </div>
                <InvoiceTableModal
                  invoices={invoices}
                  setInvoices={setInvoices}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView invoices={invoices.filter(i => i.status === 'extracted')} />
        )}

        {activeTab === 'export' && (
          <ErpExportView invoices={invoices.filter(i => i.status === 'extracted')} />
        )}
      </main>

      <footer className="bg-slate-900 text-slate-400 py-6 border-t border-slate-800 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} Invoice Processing Tool (IPT) • Indian GST & ERP Automation</p>
          <p className="text-indigo-400 font-medium">Compatible with Tally Prime, Zoho Books & Marg ERP</p>
        </div>
      </footer>
    </div>
  );
}
