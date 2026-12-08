import React, { useState } from 'react';
import { InvoiceData, LineItem, ItcInvoiceStatus, ItcLineStatus } from '../types';
import { validateInvoice } from '../utils/validation';
import { evaluateInvoiceItc } from '../utils/itcCompliance';
import { 
  Search, Edit3, Trash2, Eye, AlertTriangle, CheckCircle2, 
  X, Plus, Save, Download, Ban, ShieldCheck, ExternalLink, RefreshCw
} from 'lucide-react';
import { exportToExcel, exportToPDF } from '../utils/export';

interface InvoiceTableModalProps {
  invoices: InvoiceData[];
  setInvoices: React.Dispatch<React.SetStateAction<InvoiceData[]>>;
}

export const InvoiceTableModal: React.FC<InvoiceTableModalProps> = ({ invoices, setInvoices }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceData | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<InvoiceData | null>(null);
  const [manualItcOverride, setManualItcOverride] = useState(false);

  const filteredInvoices = invoices.filter(inv => 
    inv.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.supplierName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.supplierGstin.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (inv.natureOfSupply || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (inv.itcReason || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleOpenModal = (inv: InvoiceData, editMode = false) => {
    setSelectedInvoice(inv);
    setEditForm(JSON.parse(JSON.stringify(inv)));
    setIsEditing(editMode);
    setManualItcOverride(false);
  };

  const handleCloseModal = () => {
    setSelectedInvoice(null);
    setEditForm(null);
    setIsEditing(false);
    setManualItcOverride(false);
  };

  const handleRecheckAllItc = () => {
    setInvoices(prev => prev.map(inv => {
      if (inv.status !== 'extracted') return inv;
      const reEvaluated = evaluateInvoiceItc(inv, false);
      reEvaluated.validationWarnings = validateInvoice(reEvaluated);
      return reEvaluated;
    }));
  };

  const handleSaveEdit = () => {
    if (!editForm) return;

    let taxable = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    let grandTotal = 0;

    editForm.lineItems.forEach(li => {
      taxable += Number(li.taxableValue) || 0;
      cgst += Number(li.cgst) || 0;
      sgst += Number(li.sgst) || 0;
      igst += Number(li.igst) || 0;
      grandTotal += Number(li.totalAmount) || 0;
    });

    const rawUpdated: InvoiceData = {
      ...editForm,
      totalTaxableValue: taxable,
      totalCgst: cgst,
      totalSgst: sgst,
      totalIgst: igst,
      totalTax: cgst + sgst + igst,
      invoiceTotal: grandTotal || (taxable + cgst + sgst + igst)
    };

    const updated = evaluateInvoiceItc(rawUpdated, manualItcOverride);
    updated.validationWarnings = validateInvoice(updated);

    setInvoices(prev => prev.map(inv => inv.id === updated.id ? updated : inv));
    setSelectedInvoice(updated);
    setEditForm(JSON.parse(JSON.stringify(updated)));
    setIsEditing(false);
    setManualItcOverride(false);
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this invoice?')) {
      setInvoices(prev => prev.filter(inv => inv.id !== id));
      if (selectedInvoice?.id === id) {
        handleCloseModal();
      }
    }
  };

  const addLineItem = () => {
    if (!editForm) return;
    const newItem: LineItem = {
      id: 'li_' + Math.random().toString(36).substr(2, 6),
      description: 'New Item',
      hsnSacCode: '',
      natureOfSupply: '',
      quantity: 1,
      unit: 'Nos',
      ratePerUnit: 100,
      taxableValue: 100,
      gstRate: 18,
      cgst: 9,
      sgst: 9,
      igst: 0,
      totalAmount: 118,
      itcStatus: 'Eligible',
      itcSection: 'Section 16(1)',
      itcReason: 'Eligible business input/service'
    };
    setEditForm({
      ...editForm,
      lineItems: [...editForm.lineItems, newItem]
    });
  };

  const removeLineItem = (itemId: string) => {
    if (!editForm) return;
    setEditForm({
      ...editForm,
      lineItems: editForm.lineItems.filter(li => li.id !== itemId)
    });
  };

  const handleLineItemChange = (itemId: string, field: keyof LineItem, val: any) => {
    if (!editForm) return;
    const updatedLineItems = editForm.lineItems.map(li => {
      if (li.id === itemId) {
        const updatedItem = { ...li, [field]: val };
        if (field === 'taxableValue' || field === 'gstRate') {
          const tVal = field === 'taxableValue' ? Number(val) || 0 : li.taxableValue;
          const gRate = field === 'gstRate' ? Number(val) || 0 : li.gstRate;
          const totalTaxVal = tVal * (gRate / 100);
          const isIgst = li.igst > 0 && li.cgst === 0;
          if (isIgst) {
            updatedItem.igst = totalTaxVal;
            updatedItem.cgst = 0;
            updatedItem.sgst = 0;
          } else {
            updatedItem.cgst = totalTaxVal / 2;
            updatedItem.sgst = totalTaxVal / 2;
            updatedItem.igst = 0;
          }
          updatedItem.totalAmount = tVal + totalTaxVal;
        }
        return updatedItem;
      }
      return li;
    });

    setEditForm({ ...editForm, lineItems: updatedLineItems });
  };

  if (invoices.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <p className="text-slate-500 font-medium">No processed invoices found. Please upload invoices in the "Invoices & OCR" tab.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn">
      {/* Search and Export Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search invoice #, supplier, GSTIN, or ITC reason..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
          <button
            onClick={handleRecheckAllItc}
            className="inline-flex items-center px-4 py-2 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl text-sm font-medium hover:bg-amber-100 transition-all"
            title="Re-evaluate all invoices against CGST Act Sections 16 & 17(5)"
          >
            <RefreshCw className="w-4 h-4 mr-2" /> Recheck Sec 17(5) ITC
          </button>
          <button
            onClick={() => exportToExcel(invoices, 'tally')}
            className="inline-flex items-center px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 shadow-md transition-all"
          >
            <Download className="w-4 h-4 mr-2" /> Export Tally Excel
          </button>
          <button
            onClick={() => exportToPDF(invoices)}
            className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-md transition-all"
          >
            <Download className="w-4 h-4 mr-2" /> PDF Report
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-4 px-4">Invoice #</th>
                <th className="py-4 px-4">Supplier & GSTIN</th>
                <th className="py-4 px-4">Nature of Supply</th>
                <th className="py-4 px-4 text-right">Taxable / Total</th>
                <th className="py-4 px-4 text-right">Total GST</th>
                <th className="py-4 px-4">ITC Status & CGST Act Reason</th>
                <th className="py-4 px-4 text-center">Validation</th>
                <th className="py-4 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              {filteredInvoices.map((inv) => {
                const rateMul = inv.exchangeRate || 1;
                const hasWarnings = inv.validationWarnings.length > 0;
                const status = inv.itcStatus || 'Eligible';
                const eligibleAmt = inv.eligibleItcAmount ?? (status === 'Eligible' ? inv.totalTax * rateMul : 0);
                const blockedAmt = inv.blockedItcAmount ?? (status === 'Blocked' ? inv.totalTax * rateMul : 0);

                return (
                  <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors align-top">
                    <td className="py-4 px-4">
                      <div className="font-semibold text-indigo-600">{inv.invoiceNumber}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{inv.invoiceDate}</div>
                      {!inv.isTaxInvoice && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded text-[10px] font-semibold">
                          Not Tax Invoice
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-4">
                      <div className="font-medium text-slate-900">{inv.supplierName}</div>
                      <div className="font-mono text-xs text-slate-500 mt-0.5">{inv.supplierGstin || 'No Supplier GSTIN'}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">POS: {inv.placeOfSupply || 'N/A'}</div>
                    </td>
                    <td className="py-4 px-4 max-w-[180px]">
                      <div className="text-xs font-medium text-slate-800 line-clamp-2">
                        {inv.natureOfSupply || inv.lineItems[0]?.description || 'Goods / Services'}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <div className="text-xs text-slate-500">Taxable: ₹{(inv.totalTaxableValue * rateMul).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
                      <div className="font-bold text-slate-900 mt-0.5">₹{(inv.invoiceTotal * rateMul).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
                      {inv.currency && inv.currency !== 'INR' && (
                        <div className="text-[10px] text-slate-400">{inv.currency} @ {inv.exchangeRate}</div>
                      )}
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <div className="font-semibold text-slate-900">₹{(inv.totalTax * rateMul).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
                      {status === 'Partially Blocked' && (
                        <div className="text-[10px] mt-0.5 space-y-0.5">
                          <div className="text-emerald-600">Elig: ₹{eligibleAmt.toFixed(0)}</div>
                          <div className="text-rose-600">Blkd: ₹{blockedAmt.toFixed(0)}</div>
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-4 max-w-xs">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        {status === 'Eligible' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Eligible
                          </span>
                        )}
                        {status === 'Blocked' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <Ban className="w-3 h-3 mr-1" /> Blocked
                          </span>
                        )}
                        {status === 'Partially Blocked' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            <AlertTriangle className="w-3 h-3 mr-1" /> Partially Blocked
                          </span>
                        )}
                        {inv.itcSection && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {inv.itcSection}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 leading-snug line-clamp-2" title={inv.itcReason}>
                        {inv.itcReason || 'Eligible business supply'}
                      </p>
                    </td>
                    <td className="py-4 px-4 text-center whitespace-nowrap">
                      {hasWarnings ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200" title={inv.validationWarnings.join('\n')}>
                          <AlertTriangle className="w-3.5 h-3.5 mr-1" /> {inv.validationWarnings.length} Warning(s)
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Valid
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center space-x-1">
                        <button
                          onClick={() => handleOpenModal(inv, false)}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition-all"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenModal(inv, true)}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition-all"
                          title="Edit Invoice"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(inv.id)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-all"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail / Edit Modal */}
      {selectedInvoice && editForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  {isEditing ? 'Edit Invoice Data' : 'Invoice & GST ITC Audit'} - {editForm.invoiceNumber}
                </h3>
                <p className="text-xs text-slate-500">{editForm.fileName} • CGST Act, 2017 Sections 16 & 17(5) & CGST Rules, 2017</p>
              </div>
              <button
                onClick={handleCloseModal}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Validation Warnings Alert */}
            {editForm.validationWarnings.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start space-x-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-amber-900">GST Validation Warnings</h4>
                  <ul className="text-xs text-amber-800 list-disc list-inside mt-1 space-y-1">
                    {editForm.validationWarnings.map((warn, idx) => (
                      <li key={idx}>{warn}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* ITC Compliance Section */}
            <div className={`border rounded-2xl p-5 space-y-3 ${
              editForm.itcStatus === 'Blocked'
                ? 'bg-rose-50/60 border-rose-200'
                : editForm.itcStatus === 'Partially Blocked'
                ? 'bg-amber-50/60 border-amber-200'
                : 'bg-emerald-50/50 border-emerald-200'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 flex items-center">
                  <ShieldCheck className="w-4 h-4 text-indigo-600 mr-2" /> Input Tax Credit (ITC) Evaluation
                </h4>
                <div className="flex items-center space-x-3 text-xs font-semibold">
                  <span className="text-emerald-700 bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
                    Eligible ITC: ₹{(editForm.eligibleItcAmount ?? 0).toFixed(2)}
                  </span>
                  <span className="text-rose-700 bg-white px-2.5 py-1 rounded-lg border border-rose-200">
                    Blocked ITC: ₹{(editForm.blockedItcAmount ?? 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">ITC Status</label>
                  {isEditing ? (
                    <select
                      value={editForm.itcStatus || 'Eligible'}
                      onChange={(e) => {
                        setManualItcOverride(true);
                        setEditForm({ ...editForm, itcStatus: e.target.value as ItcInvoiceStatus });
                      }}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold"
                    >
                      <option value="Eligible">Eligible (Section 16)</option>
                      <option value="Partially Blocked">Partially Blocked (Mixed Items)</option>
                      <option value="Blocked">Blocked (Section 17(5) / Sec 16(2))</option>
                    </select>
                  ) : (
                    <p className={`text-sm font-bold ${
                      editForm.itcStatus === 'Blocked' ? 'text-rose-600' : editForm.itcStatus === 'Partially Blocked' ? 'text-amber-700' : 'text-emerald-700'
                    }`}>
                      {editForm.itcStatus || 'Eligible'} ({editForm.itcSection || 'Section 16(1)'})
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Nature of Goods / Services</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editForm.natureOfSupply || ''}
                      onChange={(e) => setEditForm({ ...editForm, natureOfSupply: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                    />
                  ) : (
                    <p className="text-sm font-medium text-slate-900">{editForm.natureOfSupply || 'Business Goods / Services'}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Statutory Reason</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editForm.itcReason || ''}
                      onChange={(e) => {
                        setManualItcOverride(true);
                        setEditForm({ ...editForm, itcReason: e.target.value });
                      }}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                    />
                  ) : (
                    <p className="text-xs text-slate-700 leading-relaxed">{editForm.itcReason || 'Eligible business supply'}</p>
                  )}
                </div>
              </div>

              {editForm.itcSources && editForm.itcSources.length > 0 && (
                <div className="pt-2 border-t border-slate-200/70">
                  <p className="text-[11px] font-semibold text-slate-500 mb-1.5">Verified GST Reference Sources:</p>
                  <div className="flex flex-wrap gap-2">
                    {editForm.itcSources.map((src, idx) => (
                      <a
                        key={idx}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-indigo-600 hover:text-indigo-800 hover:border-indigo-300 transition-colors"
                      >
                        <ExternalLink className="w-3 h-3 mr-1 shrink-0" />
                        <span className="truncate max-w-[200px]">{src.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Basic Info Form / Display */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Invoice Number</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={editForm.invoiceNumber}
                    onChange={(e) => setEditForm({ ...editForm, invoiceNumber: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                ) : (
                  <p className="text-sm font-bold text-slate-900">{editForm.invoiceNumber}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Invoice Date</label>
                {isEditing ? (
                  <input
                    type="date"
                    value={editForm.invoiceDate}
                    onChange={(e) => setEditForm({ ...editForm, invoiceDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                ) : (
                  <p className="text-sm font-medium text-slate-900">{editForm.invoiceDate}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Valid Tax Invoice?</label>
                {isEditing ? (
                  <select
                    value={editForm.isTaxInvoice ? 'yes' : 'no'}
                    onChange={(e) => setEditForm({ ...editForm, isTaxInvoice: e.target.value === 'yes' })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  >
                    <option value="yes">Yes — Tax Invoice</option>
                    <option value="no">No — Bill of Supply / Other</option>
                  </select>
                ) : (
                  <p className={`text-sm font-semibold ${editForm.isTaxInvoice ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {editForm.isTaxInvoice ? 'Yes (Tax Invoice)' : 'No (Not a Tax Invoice)'}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Supplier Name</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={editForm.supplierName}
                    onChange={(e) => setEditForm({ ...editForm, supplierName: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                ) : (
                  <p className="text-sm font-medium text-slate-900">{editForm.supplierName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Supplier GSTIN (15 chars)</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={editForm.supplierGstin}
                    onChange={(e) => setEditForm({ ...editForm, supplierGstin: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono"
                  />
                ) : (
                  <p className="text-sm font-mono font-bold text-slate-900">{editForm.supplierGstin || 'MISSING'}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Place of Supply (State)</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={editForm.placeOfSupply}
                    onChange={(e) => setEditForm({ ...editForm, placeOfSupply: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                ) : (
                  <p className="text-sm font-medium text-slate-900">{editForm.placeOfSupply || 'N/A'}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Customer Name</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={editForm.customerName}
                    onChange={(e) => setEditForm({ ...editForm, customerName: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                ) : (
                  <p className="text-sm font-medium text-slate-900">{editForm.customerName || 'N/A'}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Customer / Buyer GSTIN</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={editForm.customerGstin}
                    onChange={(e) => setEditForm({ ...editForm, customerGstin: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono"
                    placeholder="15-char Buyer GSTIN"
                  />
                ) : (
                  <p className="text-sm font-mono font-bold text-slate-900">{editForm.customerGstin || 'MISSING'}</p>
                )}
              </div>
            </div>

            {/* Line Items Table */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-slate-900">Line Items, HSN/SAC & Item-wise Sec 17(5) Audit</h4>
                {isEditing && (
                  <button
                    onClick={addLineItem}
                    className="inline-flex items-center px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-semibold hover:bg-indigo-100 transition-all"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> Add Line Item
                  </button>
                )}
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="p-3">Description</th>
                      <th className="p-3">HSN/SAC</th>
                      <th className="p-3">Taxable Val</th>
                      <th className="p-3">GST %</th>
                      <th className="p-3">CGST</th>
                      <th className="p-3">SGST</th>
                      <th className="p-3">IGST</th>
                      <th className="p-3">Total</th>
                      <th className="p-3">ITC Status & Reason</th>
                      {isEditing && <th className="p-3 text-center">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {editForm.lineItems.map((li) => (
                      <tr key={li.id}>
                        <td className="p-3">
                          {isEditing ? (
                            <input
                              type="text"
                              value={li.description}
                              onChange={(e) => handleLineItemChange(li.id, 'description', e.target.value)}
                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg"
                            />
                          ) : (
                            <div>
                              <div className="font-medium text-slate-900">{li.description}</div>
                              {li.natureOfSupply && <div className="text-[10px] text-slate-500">{li.natureOfSupply}</div>}
                            </div>
                          )}
                        </td>
                        <td className="p-3 font-mono">
                          {isEditing ? (
                            <input
                              type="text"
                              value={li.hsnSacCode}
                              onChange={(e) => handleLineItemChange(li.id, 'hsnSacCode', e.target.value)}
                              className="w-20 px-2 py-1 bg-white border border-slate-200 rounded-lg font-mono"
                            />
                          ) : (
                            li.hsnSacCode || 'N/A'
                          )}
                        </td>
                        <td className="p-3">
                          {isEditing ? (
                            <input
                              type="number"
                              value={li.taxableValue}
                              onChange={(e) => handleLineItemChange(li.id, 'taxableValue', Number(e.target.value))}
                              className="w-20 px-2 py-1 bg-white border border-slate-200 rounded-lg"
                            />
                          ) : (
                            `₹${li.taxableValue}`
                          )}
                        </td>
                        <td className="p-3">
                          {isEditing ? (
                            <select
                              value={li.gstRate}
                              onChange={(e) => handleLineItemChange(li.id, 'gstRate', Number(e.target.value))}
                              className="px-2 py-1 bg-white border border-slate-200 rounded-lg"
                            >
                              <option value={0}>0%</option>
                              <option value={5}>5%</option>
                              <option value={12}>12%</option>
                              <option value={18}>18%</option>
                              <option value={28}>28%</option>
                              <option value={40}>40%</option>
                            </select>
                          ) : (
                            `${li.gstRate}%`
                          )}
                        </td>
                        <td className="p-3">₹{li.cgst.toFixed(2)}</td>
                        <td className="p-3">₹{li.sgst.toFixed(2)}</td>
                        <td className="p-3">₹{li.igst.toFixed(2)}</td>
                        <td className="p-3 font-bold">₹{li.totalAmount.toFixed(2)}</td>
                        <td className="p-3 max-w-[210px]">
                          {isEditing ? (
                            <div className="space-y-1">
                              <select
                                value={li.itcStatus || 'Eligible'}
                                onChange={(e) => handleLineItemChange(li.id, 'itcStatus', e.target.value as ItcLineStatus)}
                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg font-semibold"
                              >
                                <option value="Eligible">Eligible</option>
                                <option value="Blocked">Blocked</option>
                              </select>
                              <input
                                type="text"
                                value={li.itcReason || ''}
                                onChange={(e) => handleLineItemChange(li.id, 'itcReason', e.target.value)}
                                placeholder="Reason"
                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-[11px]"
                              />
                            </div>
                          ) : (
                            <div>
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                li.itcStatus === 'Blocked' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}>
                                {li.itcStatus || 'Eligible'} {li.itcSection ? `(${li.itcSection})` : ''}
                              </span>
                              {li.itcReason && <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">{li.itcReason}</p>}
                            </div>
                          )}
                        </td>
                        {isEditing && (
                          <td className="p-3 text-center">
                            <button
                              onClick={() => removeLineItem(li.id)}
                              className="text-rose-500 hover:text-rose-700"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Grand Totals Footer */}
            <div className="bg-slate-50 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between text-sm">
              <div className="space-y-1">
                <p><span className="font-semibold">Total Taxable:</span> ₹{editForm.totalTaxableValue.toFixed(2)}</p>
                <p><span className="font-semibold">Total Tax (CGST+SGST+IGST):</span> ₹{editForm.totalTax.toFixed(2)}</p>
              </div>
              <div className="text-right mt-2 sm:mt-0">
                <p className="text-xs text-slate-500">Invoice Grand Total</p>
                <p className="text-xl font-extrabold text-indigo-600">₹{editForm.invoiceTotal.toFixed(2)}</p>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
              {isEditing ? (
                <>
                  <button
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    className="inline-flex items-center px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 shadow-md"
                  >
                    <Save className="w-4 h-4 mr-2" /> Save & Re-evaluate
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => setIsEditing(true)}
                    className="inline-flex items-center px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-sm font-semibold hover:bg-indigo-100"
                  >
                    <Edit3 className="w-4 h-4 mr-2" /> Edit Invoice
                  </button>
                  <button
                    onClick={handleCloseModal}
                    className="px-5 py-2 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800"
                  >
                    Close
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
