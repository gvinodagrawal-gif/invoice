import React from 'react';
import { InvoiceData } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell 
} from 'recharts';
import { ShieldCheck, Layers, FileText } from 'lucide-react';

interface AnalyticsViewProps {
  invoices: InvoiceData[];
}

const COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ invoices }) => {
  // Place of supply distribution
  const posMap: { [key: string]: number } = {};
  invoices.forEach(inv => {
    const pos = inv.placeOfSupply || 'Unknown State';
    posMap[pos] = (posMap[pos] || 0) + (inv.invoiceTotal * (inv.exchangeRate || 1));
  });

  const posData = Object.keys(posMap).map(pos => ({
    state: pos,
    spend: Number(posMap[pos].toFixed(2))
  })).sort((a, b) => b.spend - a.spend);

  // HSN code summary
  const hsnMap: { [key: string]: { count: number; total: number } } = {};
  invoices.forEach(inv => {
    inv.lineItems.forEach(li => {
      const hsn = li.hsnSacCode || 'Unspecified';
      if (!hsnMap[hsn]) {
        hsnMap[hsn] = { count: 0, total: 0 };
      }
      hsnMap[hsn].count += 1;
      hsnMap[hsn].total += li.taxableValue * (inv.exchangeRate || 1);
    });
  });

  const hsnData = Object.keys(hsnMap).map(hsn => ({
    hsn,
    count: hsnMap[hsn].count,
    total: Number(hsnMap[hsn].total.toFixed(2))
  })).sort((a, b) => b.total - a.total);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
        <h3 className="text-lg font-bold text-slate-900 mb-2">GST & Place of Supply Breakdown</h3>
        <p className="text-sm text-slate-500 mb-6">Analyze state-wise spend distribution and HSN/SAC code utilization for GST return filing (GSTR-2B reconciliation).</p>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* State-wise Spend */}
          <div className="bg-slate-50 rounded-2xl p-6">
            <h4 className="text-sm font-bold text-slate-800 mb-4">Spend by Place of Supply (State)</h4>
            <div className="h-64">
              {posData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm">No data available</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={posData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="state" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Spend']} />
                    <Bar dataKey="spend" fill="#06b6d4" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* ITC Summary Card */}
          <div className="bg-indigo-50/50 border border-indigo-100 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center mb-4 shadow-md">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900 mb-2">Input Tax Credit (ITC) Compliance Summary</h4>
              <p className="text-sm text-slate-600 mb-4">
                Net claimable ITC under CGST Act Section 16 after deducting blocked credits under Section 17(5) & Section 16(2).
              </p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-1 border-b border-indigo-100">
                  <span className="text-slate-600">Eligible CGST (Sec 16):</span>
                  <span className="font-bold text-slate-900">₹{invoices.reduce((acc, inv) => {
                    const rateMul = inv.exchangeRate || 1;
                    if (inv.lineItems.length > 0) {
                      return acc + inv.lineItems.filter(l => l.itcStatus !== 'Blocked').reduce((s, l) => s + (l.cgst || 0) * rateMul, 0);
                    }
                    return acc + (inv.itcStatus === 'Blocked' ? 0 : (inv.totalCgst || 0) * rateMul);
                  }, 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-indigo-100">
                  <span className="text-slate-600">Eligible SGST (Sec 16):</span>
                  <span className="font-bold text-slate-900">₹{invoices.reduce((acc, inv) => {
                    const rateMul = inv.exchangeRate || 1;
                    if (inv.lineItems.length > 0) {
                      return acc + inv.lineItems.filter(l => l.itcStatus !== 'Blocked').reduce((s, l) => s + (l.sgst || 0) * rateMul, 0);
                    }
                    return acc + (inv.itcStatus === 'Blocked' ? 0 : (inv.totalSgst || 0) * rateMul);
                  }, 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-indigo-100">
                  <span className="text-slate-600">Eligible IGST (Sec 16):</span>
                  <span className="font-bold text-slate-900">₹{invoices.reduce((acc, inv) => {
                    const rateMul = inv.exchangeRate || 1;
                    if (inv.lineItems.length > 0) {
                      return acc + inv.lineItems.filter(l => l.itcStatus !== 'Blocked').reduce((s, l) => s + (l.igst || 0) * rateMul, 0);
                    }
                    return acc + (inv.itcStatus === 'Blocked' ? 0 : (inv.totalIgst || 0) * rateMul);
                  }, 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-rose-100">
                  <span className="text-rose-700 font-medium">Blocked ITC (Sec 17(5) / Sec 16(2)):</span>
                  <span className="font-bold text-rose-600">₹{invoices.reduce((acc, inv) => acc + (inv.blockedItcAmount ?? (inv.itcStatus === 'Blocked' ? inv.totalTax * (inv.exchangeRate || 1) : 0)), 0).toFixed(2)}</span>
                </div>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-indigo-200 flex justify-between items-center">
              <span className="font-bold text-slate-900">Net Eligible ITC Claimable:</span>
              <span className="text-xl font-extrabold text-emerald-600">
                ₹{invoices.reduce((acc, inv) => acc + (inv.eligibleItcAmount ?? (inv.itcStatus === 'Blocked' ? 0 : inv.totalTax * (inv.exchangeRate || 1))), 0).toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* HSN Summary Table */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
        <h3 className="text-lg font-bold text-slate-900 mb-4">HSN / SAC Code Summary</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4">HSN / SAC Code</th>
                <th className="py-3 px-4 text-center">Item Count</th>
                <th className="py-3 px-4 text-right">Total Taxable Value (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hsnData.map((hsn, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-mono font-semibold text-slate-900">{hsn.hsn}</td>
                  <td className="py-3 px-4 text-center">{hsn.count}</td>
                  <td className="py-3 px-4 text-right font-medium">₹{hsn.total.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
