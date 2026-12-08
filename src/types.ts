export type ItcLineStatus = 'Eligible' | 'Blocked';
export type ItcInvoiceStatus = 'Eligible' | 'Blocked' | 'Partially Blocked';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface LineItem {
  id: string;
  description: string;
  hsnSacCode: string;
  natureOfSupply?: string;
  quantity: number;
  unit: string;
  ratePerUnit: number;
  taxableValue: number;
  gstRate: number; // 0, 5, 12, 18, 28, 40, etc.
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  itcStatus?: ItcLineStatus;
  itcSection?: string;
  itcReason?: string;
}

export interface InvoiceData {
  id: string;
  fileName: string;
  fileSize: number;
  extractedAt: string;
  isTaxInvoice: boolean;
  supplierName: string;
  supplierGstin: string;
  supplierState: string;
  customerName: string;
  customerGstin: string;
  customerState: string;
  invoiceNumber: string;
  invoiceDate: string;
  placeOfSupply: string;
  currency: string;
  exchangeRate: number;
  natureOfSupply?: string;
  itcStatus: ItcInvoiceStatus;
  itcSection?: string;
  itcReason: string;
  eligibleItcAmount?: number;
  blockedItcAmount?: number;
  itcSources?: GroundingSource[];
  lineItems: LineItem[];
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalTax: number;
  invoiceTotal: number;
  notes?: string;
  status: 'pending' | 'extracting' | 'extracted' | 'error';
  errorMessage?: string;
  validationWarnings: string[];
}
