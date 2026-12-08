import React from 'react';
import { InvoiceData } from '../types';
import { exportToExcel, exportToCSV, exportToPDF } from '../utils/export';
import { Download, FileSpreadsheet, FileText, CheckCircle2, ShieldCheck, Database } from 'lucide-react';

interface ErpExportViewProps {
  invoices: InvoiceData[];
}

export const ErpExportView: React.FC<ErpExportViewProps> = ({ invoices }) => {
  const totalInvoices = invoices.length;
  const totalSpend = invoices.reduce((acc, inv) => acc + (inv.invoiceTotal * (inv.exchangeRate || 1)), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      <div className="bg-gradient-to-r from-indigo-900 to-slate-900 text-white rounded-3xl p-8 shadow-xl">
        <div className="max-w-3xl">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 mb-4">
            <Database className="w-3.5 h-3.5 mr-1.5" /> ERP Integration Hub
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-3">Export to Indian Accounting Softwares</h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-6">
            Export processed invoices formatted specifically for Tally Prime, Zoho Books, Marg ERP, Excel, CSV, and PDF. All HSN codes, GSTINs, CGST, SGST, and IGST breakdowns are structured for seamless voucher import.
          </p>
          <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-300">
            <span className="flex items-center"><CheckCircle2 className="w-4 h-4 text-emerald-400 mr-1.5" /> Tally XML / Excel Vouchers</span>
            <span className="flex items-center"><CheckCircle2 className="w-4 h-4 text-emerald-400 mr-1.5" /> Zoho Purchase Register</span>
            <span className="flex items-center"><CheckCircle2 className="w-4 h-4 text-emerald-400 mr-1.5" /> Marg ERP Format</span>
          </div>
        </div>
      </div>

      {/* Export Options Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Tally ERP / Prime Export */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between hover:shadow-md transition-all">
          <div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-4">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Tally Prime & ERP Excel</h3>
            <p className="text-sm text-slate-500 mb-6">
              Standard Excel sheet with Voucher type, Ledger accounts, Supplier GSTIN, HSN, Taxable value, and CGST/SGST/IGST ledgers.
            </p>
          </div>
          <button
            onClick={() => exportToExcel(invoices, 'tally')}
            disabled={totalInvoices === 0}
            className={`w-full py-3 rounded-xl font-semibold text-sm shadow-md transition-all flex items-center justify-center ${
              totalInvoices === 0 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-600/30'
            }`}
          >
            <Download className="w-4 h-4 mr-2" /> Download Tally Excel
          </button>
        </div>

        {/* Zoho Books & Marg Export */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between hover:shadow-md transition-all">
          <div>
            <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 mb-4">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Zoho Books & Marg ERP</h3>
            <p className="text-sm text-slate-500 mb-6">
              Comprehensive columnar bill register format compatible with Zoho Books bulk bill import and Marg ERP purchase entries.
            </p>
          </div>
          <button
            onClick={() => exportToExcel(invoices, 'zoho')}
            disabled={totalInvoices === 0}
            className={`w-full py-3 rounded-xl font-semibold text-sm shadow-md transition-all flex items-center justify-center ${
              totalInvoices === 0 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-600/30'
            }`}
          >
            <Download className="w-4 h-4 mr-2" /> Download Zoho / Marg Excel
          </button>
        </div>

        {/* CSV & PDF Reports */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between hover:shadow-md transition-all">
          <div>
            <div className="w-12 h-12 rounded-xl bg-cyan-50 flex items-center justify-center text-cyan-600 mb-4">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">CSV & PDF Summary</h3>
            <p className="text-sm text-slate-500 mb-6">
              Flat CSV export for custom analysis and formatted PDF batch audit report with complete totals and validation statuses.
            </p>
          </div>
          <div className="space-y-2">
            <button
              onClick={() => exportToCSV(invoices)}
              disabled={totalInvoices === 0}
              className={`w-full py-2.5 rounded-xl font-semibold text-sm border border-slate-200 transition-all flex items-center justify-center ${
                totalInvoices === 0 ? 'bg-slate-50 text-slate-300 cursor-not-allowed' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Download className="w-4 h-4 mr-2 text-slate-500" /> Download CSV
            </button>
            <button
              onClick={() => exportToPDF(invoices)}
              disabled={totalInvoices === 0}
              className={`w-full py-2.5 rounded-xl font-semibold text-sm transition-all flex items-center justify-center ${
                totalInvoices === 0 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Download className="w-4 h-4 mr-2" /> Download PDF Report
            </button>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-bold text-slate-900">Batch Ready for Export</h4>
            <p className="text-xs text-slate-500">{totalInvoices} invoice(s) processed with total value ₹{totalSpend.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            GST Compliant
          </span>
        </div>
      </div>
    </div>
  );
};
