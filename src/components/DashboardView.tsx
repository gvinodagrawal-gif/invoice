import React from 'react';
import { InvoiceData } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, LineChart, Line, Legend 
} from 'recharts';
import { FileText, IndianRupee, ShieldCheck, TrendingUp, CheckCircle2, Ban, PieChart as PieIcon } from 'lucide-react';

interface DashboardViewProps {
  invoices: InvoiceData[];
  onNavigateToInvoices: () => void;
}

const COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export const DashboardView: React.FC<DashboardViewProps> = ({ invoices, onNavigateToInvoices }) => {
  const totalInvoices = invoices.length;
  const totalSpend = invoices.reduce((acc, inv) => acc + (inv.invoiceTotal * (inv.exchangeRate || 1)), 0);
  const totalTax = invoices.reduce((acc, inv) => acc + (inv.totalTax * (inv.exchangeRate || 1)), 0);
  const validInvoices = invoices.filter(inv => inv.validationWarnings.length === 0).length;

  // Compute accurate line-item-aware Eligible vs Blocked ITC across all invoices
  let eligibleItc = 0;
  let blockedItc = 0;
  let eligibleInvoiceCount = 0;
  let blockedInvoiceCount = 0;
  let partialInvoiceCount = 0;

  const blockedSectionMap: { [section: string]: number } = {};

  invoices.forEach(inv => {
    const rateMul = inv.exchangeRate || 1;
    const invTax = (inv.totalTax || 0) * rateMul;
    const elig = inv.eligibleItcAmount !== undefined
      ? inv.eligibleItcAmount
      : (inv.itcStatus === 'Blocked' ? 0 : invTax);
    const blkd = inv.blockedItcAmount !== undefined
      ? inv.blockedItcAmount
      : (inv.itcStatus === 'Blocked' ? invTax : 0);

    eligibleItc += elig;
    blockedItc += blkd;

    if (inv.itcStatus === 'Blocked') blockedInvoiceCount++;
    else if (inv.itcStatus === 'Partially Blocked') partialInvoiceCount++;
    else eligibleInvoiceCount++;

    if (blkd > 0) {
      if (inv.lineItems && inv.lineItems.length > 0) {
        const blockedLines = inv.lineItems.filter(li => li.itcStatus === 'Blocked');
        if (blockedLines.length > 0) {
          blockedLines.forEach(li => {
            const sec = li.itcSection || inv.itcSection || 'Section 17(5)';
            const lineTax = ((li.cgst || 0) + (li.sgst || 0) + (li.igst || 0)) * rateMul;
            blockedSectionMap[sec] = (blockedSectionMap[sec] || 0) + lineTax;
          });
        } else {
          const sec = inv.itcSection || 'Section 17(5)';
          blockedSectionMap[sec] = (blockedSectionMap[sec] || 0) + blkd;
        }
      } else {
        const sec = inv.itcSection || 'Section 17(5)';
        blockedSectionMap[sec] = (blockedSectionMap[sec] || 0) + blkd;
      }
    }
  });

  const totalItcEvaluated = eligibleItc + blockedItc;
  const eligiblePctOfTax = totalItcEvaluated > 0 ? (eligibleItc / totalItcEvaluated) * 100 : 0;
  const blockedPctOfTax = totalItcEvaluated > 0 ? (blockedItc / totalItcEvaluated) * 100 : 0;
  const eligiblePctOfSpend = totalSpend > 0 ? (eligibleItc / totalSpend) * 100 : 0;
  const blockedPctOfSpend = totalSpend > 0 ? (blockedItc / totalSpend) * 100 : 0;

  const itcPortionData = [
    { name: 'Eligible ITC (Sec 16)', value: Number(eligibleItc.toFixed(2)), color: '#10b981' },
    { name: 'Blocked ITC (Sec 17(5) / Sec 16(2))', value: Number(blockedItc.toFixed(2)), color: '#ef4444' }
  ].filter(d => d.value > 0);

  const blockedBySection = Object.entries(blockedSectionMap)
    .map(([section, amount]) => ({ section, amount: Number(amount.toFixed(2)) }))
    .sort((a, b) => b.amount - a.amount);

  // GST rate distribution
  const gstRateMap: { [key: number]: number } = {};
  invoices.forEach(inv => {
    inv.lineItems.forEach(item => {
      const rate = item.gstRate || 0;
      const taxVal = (item.cgst + item.sgst + item.igst) * (inv.exchangeRate || 1);
      gstRateMap[rate] = (gstRateMap[rate] || 0) + taxVal;
    });
  });

  const gstRateData = Object.keys(gstRateMap).map(rate => ({
    name: `${rate}% GST`,
    value: Number(gstRateMap[Number(rate)].toFixed(2))
  })).sort((a, b) => parseFloat(a.name) - parseFloat(b.name));

  // Monthly spend trend
  const monthlyMap: { [key: string]: number } = {};
  invoices.forEach(inv => {
    const month = inv.invoiceDate ? inv.invoiceDate.slice(0, 7) : 'Unknown';
    monthlyMap[month] = (monthlyMap[month] || 0) + (inv.invoiceTotal * (inv.exchangeRate || 1));
  });

  const monthlyData = Object.keys(monthlyMap).sort().map(month => ({
    month,
    spend: Number(monthlyMap[month].toFixed(2))
  }));

  // Top suppliers spend
  const supplierMap: { [key: string]: number } = {};
  invoices.forEach(inv => {
    const supp = inv.supplierName || 'Unknown Supplier';
    supplierMap[supp] = (supplierMap[supp] || 0) + (inv.invoiceTotal * (inv.exchangeRate || 1));
  });

  const supplierData = Object.keys(supplierMap)
    .map(supp => ({ supplier: supp.length > 15 ? supp.slice(0, 15) + '...' : supp, spend: Number(supplierMap[supp].toFixed(2)) }))
    .sort((a, b) => b.spend - a.spend)
    .slice(0, 5);

  if (totalInvoices === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-100 p-12 max-w-2xl mx-auto">
          <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-6 text-indigo-600 shadow-inner">
            <FileText className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-3">No Invoices Processed Yet</h2>
          <p className="text-slate-600 mb-8">
            Upload your Indian GST invoices in PDF or image format (JPG/PNG) to automatically extract line items, HSN codes, check CGST Section 16 & 17(5) ITC eligibility, and generate ERP-ready reports.
          </p>
          <button
            onClick={onNavigateToInvoices}
            className="inline-flex items-center px-6 py-3 rounded-xl bg-indigo-600 text-white font-semibold shadow-lg shadow-indigo-600/30 hover:bg-indigo-700 transition-all transform hover:-translate-y-0.5"
          >
            Upload Invoices Now
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <FileText className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">Processed</span>
          </div>
          <p className="text-sm font-medium text-slate-500">Total Invoices</p>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">{totalInvoices}</h3>
          <p className="text-xs text-slate-500 mt-2 flex items-center">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mr-1" /> {validInvoices} fully validated
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <IndianRupee className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">Total Spend</span>
          </div>
          <p className="text-sm font-medium text-slate-500">Total Value of All Invoices</p>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">₹{totalSpend.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</h3>
          <p className="text-xs text-emerald-600 mt-2 flex items-center">
            <TrendingUp className="w-3.5 h-3.5 mr-1" /> Total GST: ₹{totalTax.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-50 flex items-center justify-center text-cyan-600">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-700">
              {eligiblePctOfTax.toFixed(1)}% of GST
            </span>
          </div>
          <p className="text-sm font-medium text-slate-500">Eligible ITC (Sec 16)</p>
          <h3 className="text-2xl font-bold text-emerald-700 mt-1">₹{eligibleItc.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</h3>
          <p className="text-xs text-slate-500 mt-2">{eligiblePctOfSpend.toFixed(2)}% of total invoice spend</p>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
              <Ban className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700">
              {blockedPctOfTax.toFixed(1)}% of GST
            </span>
          </div>
          <p className="text-sm font-medium text-slate-500">Blocked ITC (Sec 17(5))</p>
          <h3 className="text-2xl font-bold text-rose-600 mt-1">₹{blockedItc.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</h3>
          <p className="text-xs text-rose-600 mt-2">{blockedPctOfSpend.toFixed(2)}% of total invoice spend</p>
        </div>
      </div>

      {/* Dedicated Eligible vs Blocked ITC Portion Breakdown */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center">
              <PieIcon className="w-5 h-5 mr-2 text-indigo-600" />
              Portion of Eligible & Blocked ITC in Total of All Invoices
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              CGST Act, 2017 (Sections 16 & 17(5)) & CGST Rules, 2017 audit across ₹{totalSpend.toLocaleString('en-IN', { maximumFractionDigits: 2 })} total invoice value
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {eligibleInvoiceCount} Eligible
            </span>
            {partialInvoiceCount > 0 && (
              <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                {partialInvoiceCount} Mixed
              </span>
            )}
            <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
              {blockedInvoiceCount} Blocked
            </span>
          </div>
        </div>

        {/* Stacked Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-emerald-700">
              Eligible ITC: ₹{eligibleItc.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ({eligiblePctOfTax.toFixed(1)}% of Total Tax | {eligiblePctOfSpend.toFixed(2)}% of Total Spend)
            </span>
            <span className="text-rose-600">
              Blocked ITC: ₹{blockedItc.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ({blockedPctOfTax.toFixed(1)}% of Total Tax | {blockedPctOfSpend.toFixed(2)}% of Total Spend)
            </span>
          </div>
          <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden flex">
            {totalItcEvaluated > 0 ? (
              <>
                <div
                  className="bg-emerald-500 h-full transition-all"
                  style={{ width: `${eligiblePctOfTax}%` }}
                  title={`Eligible ITC: ${eligiblePctOfTax.toFixed(1)}%`}
                />
                <div
                  className="bg-rose-500 h-full transition-all"
                  style={{ width: `${blockedPctOfTax}%` }}
                  title={`Blocked ITC: ${blockedPctOfTax.toFixed(1)}%`}
                />
              </>
            ) : (
              <div className="bg-slate-300 h-full w-full" />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
          <div className="h-60">
            {itcPortionData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                No GST tax component across uploaded invoices
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={itcPortionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    dataKey="value"
                    label={({ name, percent }) => `${(name || '').split(' ')[0]} (${((percent || 0) * 100).toFixed(1)}%)`}
                  >
                    {itcPortionData.map((entry, index) => (
                      <Cell key={`itc-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Amount']} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">Blocked ITC Breakdown by CGST Section</h4>
            {blockedBySection.length === 0 ? (
              <p className="text-xs text-emerald-700 font-medium py-4">
                No blocked credit detected under Section 17(5) or Section 16(2) across your processed invoices.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {blockedBySection.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs">
                    <span className="font-semibold text-slate-800">{item.section}</span>
                    <span className="font-bold text-rose-600">₹{item.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Monthly Spend Trend */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-base font-bold text-slate-900 mb-4">Monthly Spend Trend</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Spend']} />
                <Line type="monotone" dataKey="spend" stroke="#4f46e5" strokeWidth={3} dot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* GST Rate Distribution */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-base font-bold text-slate-900 mb-4">GST Distribution by Rate</h3>
          <div className="h-72 flex items-center justify-center">
            {gstRateData.length === 0 ? (
              <p className="text-slate-400 text-sm">No tax data available</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={gstRateData}
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    dataKey="value"
                    label={({ name, percent }) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                  >
                    {gstRateData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Tax Amount']} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Top Suppliers Spend */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 lg:col-span-2">
          <h3 className="text-base font-bold text-slate-900 mb-4">Top Suppliers by Spend</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={supplierData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" stroke="#64748b" fontSize={12} />
                <YAxis dataKey="supplier" type="category" stroke="#64748b" fontSize={12} width={120} />
                <Tooltip formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Total Spend']} />
                <Bar dataKey="spend" fill="#4f46e5" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
