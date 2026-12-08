import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { InvoiceData } from '../types';

export function exportToExcel(invoices: InvoiceData[], formatType: 'tally' | 'zoho' | 'marg' | 'standard' = 'tally') {
  const flattenedData: any[] = [];

  invoices.forEach((inv) => {
    const rateMul = inv.exchangeRate || 1;
    inv.lineItems.forEach((item, idx) => {
      const lineTaxInr = ((item.cgst || 0) + (item.sgst || 0) + (item.igst || 0)) * rateMul;
      const lineItcStatus = item.itcStatus || (inv.itcStatus === 'Blocked' ? 'Blocked' : 'Eligible');

      flattenedData.push({
        'Voucher Type': inv.isTaxInvoice ? 'Purchase Tax Invoice' : 'Bill of Supply / Invoice',
        'Invoice No': inv.invoiceNumber,
        'Invoice Date': inv.invoiceDate,
        'Supplier Name': inv.supplierName,
        'Supplier GSTIN': inv.supplierGstin,
        'Supplier State': inv.supplierState,
        'Customer Name': inv.customerName,
        'Customer GSTIN': inv.customerGstin,
        'Place of Supply': inv.placeOfSupply,
        'Item No': idx + 1,
        'Item Description': item.description,
        'Nature of Supply': item.natureOfSupply || inv.natureOfSupply || '',
        'HSN/SAC Code': item.hsnSacCode,
        'Quantity': item.quantity,
        'Unit': item.unit,
        'Rate per Unit': item.ratePerUnit,
        'Taxable Value (INR)': (item.taxableValue * rateMul).toFixed(2),
        'GST Rate (%)': item.gstRate,
        'CGST (INR)': (item.cgst * rateMul).toFixed(2),
        'SGST/UTGST (INR)': (item.sgst * rateMul).toFixed(2),
        'IGST (INR)': (item.igst * rateMul).toFixed(2),
        'Line Total (INR)': (item.totalAmount * rateMul).toFixed(2),
        'Currency': inv.currency || 'INR',
        'Exchange Rate': rateMul,
        'Invoice Grand Total (INR)': (inv.invoiceTotal * rateMul).toFixed(2),
        'Item ITC Status': lineItcStatus,
        'CGST Act Section': item.itcSection || inv.itcSection || 'Section 16(1)',
        'Eligible ITC (INR)': (lineItcStatus === 'Eligible' ? lineTaxInr : 0).toFixed(2),
        'Blocked ITC (INR)': (lineItcStatus === 'Blocked' ? lineTaxInr : 0).toFixed(2),
        'ITC Reason': item.itcReason || inv.itcReason || 'Eligible business supply',
        'Validation Status': inv.validationWarnings.length === 0 ? 'Valid' : 'Has Warnings'
      });
    });
  });

  const worksheet = XLSX.utils.json_to_sheet(flattenedData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Invoices GST Register');

  // Add summary sheet
  const summaryData = invoices.map(inv => {
    const rateMul = inv.exchangeRate || 1;
    const invTax = (inv.totalTax || 0) * rateMul;
    const eligibleItc = inv.eligibleItcAmount ?? (inv.itcStatus === 'Blocked' ? 0 : invTax);
    const blockedItc = inv.blockedItcAmount ?? (inv.itcStatus === 'Blocked' ? invTax : 0);

    return {
      'Invoice Number': inv.invoiceNumber,
      'Date': inv.invoiceDate,
      'Supplier': inv.supplierName,
      'Supplier GSTIN': inv.supplierGstin,
      'Customer GSTIN': inv.customerGstin,
      'Place of Supply': inv.placeOfSupply,
      'Nature of Supply': inv.natureOfSupply || '',
      'Taxable Value': (inv.totalTaxableValue * rateMul).toFixed(2),
      'CGST': (inv.totalCgst * rateMul).toFixed(2),
      'SGST': (inv.totalSgst * rateMul).toFixed(2),
      'IGST': (inv.totalIgst * rateMul).toFixed(2),
      'Total Tax': invTax.toFixed(2),
      'Invoice Total': (inv.invoiceTotal * rateMul).toFixed(2),
      'ITC Status': inv.itcStatus || 'Eligible',
      'CGST Section': inv.itcSection || 'Section 16(1)',
      'Eligible ITC (INR)': eligibleItc.toFixed(2),
      'Blocked ITC (INR)': blockedItc.toFixed(2),
      'ITC Reason': inv.itcReason || 'Eligible business supply',
      'Currency': inv.currency || 'INR'
    };
  });

  const summarySheet = XLSX.utils.json_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Invoice Summary');

  const fileName = `IPT_GST_Invoices_${formatType.toUpperCase()}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

export function exportToCSV(invoices: InvoiceData[]) {
  const flattenedData: any[] = [];

  invoices.forEach((inv) => {
    const rateMul = inv.exchangeRate || 1;
    inv.lineItems.forEach((item) => {
      const lineTaxInr = ((item.cgst || 0) + (item.sgst || 0) + (item.igst || 0)) * rateMul;
      const lineItcStatus = item.itcStatus || (inv.itcStatus === 'Blocked' ? 'Blocked' : 'Eligible');

      flattenedData.push({
        InvoiceNo: inv.invoiceNumber,
        Date: inv.invoiceDate,
        Supplier: inv.supplierName,
        SupplierGSTIN: inv.supplierGstin,
        Customer: inv.customerName,
        CustomerGSTIN: inv.customerGstin,
        PlaceOfSupply: inv.placeOfSupply,
        NatureOfSupply: item.natureOfSupply || inv.natureOfSupply || '',
        Description: item.description,
        HSN_SAC: item.hsnSacCode,
        TaxableValue: (item.taxableValue * rateMul).toFixed(2),
        GSTRate: item.gstRate,
        CGST: (item.cgst * rateMul).toFixed(2),
        SGST: (item.sgst * rateMul).toFixed(2),
        IGST: (item.igst * rateMul).toFixed(2),
        TotalAmount: (item.totalAmount * rateMul).toFixed(2),
        ITCStatus: lineItcStatus,
        CGSTSection: item.itcSection || inv.itcSection || 'Section 16(1)',
        EligibleITC_INR: (lineItcStatus === 'Eligible' ? lineTaxInr : 0).toFixed(2),
        BlockedITC_INR: (lineItcStatus === 'Blocked' ? lineTaxInr : 0).toFixed(2),
        ITCReason: item.itcReason || inv.itcReason || 'Eligible business supply'
      });
    });
  });

  const worksheet = XLSX.utils.json_to_sheet(flattenedData);
  const csvOutput = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csvOutput], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `IPT_Invoices_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportToPDF(invoices: InvoiceData[]) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFontSize(18);
  doc.setTextColor(30, 41, 59);
  doc.text('Invoice Processing Tool (IPT) - Batch GST & Sec 17(5) ITC Compliance Report', 14, 15);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated on: ${new Date().toLocaleString()} | Total Invoices: ${invoices.length}`, 14, 22);

  const tableRows: any[] = [];
  let totalSpend = 0;
  let totalEligibleItc = 0;
  let totalBlockedItc = 0;

  invoices.forEach(inv => {
    const rateMul = inv.exchangeRate || 1;
    const invTotal = inv.invoiceTotal * rateMul;
    const invTax = inv.totalTax * rateMul;
    const elig = inv.eligibleItcAmount ?? (inv.itcStatus === 'Blocked' ? 0 : invTax);
    const blkd = inv.blockedItcAmount ?? (inv.itcStatus === 'Blocked' ? invTax : 0);

    totalSpend += invTotal;
    totalEligibleItc += elig;
    totalBlockedItc += blkd;

    tableRows.push([
      inv.invoiceNumber,
      inv.invoiceDate,
      inv.supplierName,
      inv.natureOfSupply || inv.lineItems[0]?.description || 'Goods/Services',
      `Rs. ${(inv.totalTaxableValue * rateMul).toFixed(2)}`,
      `Rs. ${elig.toFixed(2)}`,
      `Rs. ${blkd.toFixed(2)}`,
      `${inv.itcStatus || 'Eligible'} (${inv.itcSection || 'Sec 16'})`,
      inv.itcReason || 'Business supply'
    ]);
  });

  autoTable(doc, {
    startY: 28,
    head: [['Invoice No', 'Date', 'Supplier', 'Nature of Supply', 'Taxable Val', 'Eligible ITC', 'Blocked ITC', 'ITC Status', 'ITC Reason']],
    body: tableRows,
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229] },
    styles: { fontSize: 8, cellPadding: 2.5 }
  });

  const finalY = (doc as any).lastAutoTable.finalY || 100;
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Summary: Total Invoices: ${invoices.length} | Spend: Rs. ${totalSpend.toFixed(2)} | Eligible ITC: Rs. ${totalEligibleItc.toFixed(2)} | Blocked ITC: Rs. ${totalBlockedItc.toFixed(2)}`, 14, finalY + 10);

  doc.save(`IPT_ITC_Compliance_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}
