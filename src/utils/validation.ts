import { InvoiceData } from '../types';

export const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/;

export function validateInvoice(invoice: InvoiceData): string[] {
  const warnings: string[] = [];

  // 1. Supplier GSTIN Validation
  if (!invoice.supplierGstin) {
    warnings.push('Supplier GSTIN is missing.');
  } else if (!GSTIN_REGEX.test(invoice.supplierGstin.trim().toUpperCase())) {
    warnings.push(`Supplier GSTIN format is invalid (${invoice.supplierGstin}). Expected 15 characters (e.g. 27AAAPA1234A1Z5).`);
  }

  // 2. Customer GSTIN Validation (if provided)
  if (invoice.customerGstin && invoice.customerGstin.trim() !== '' && invoice.customerGstin.toUpperCase() !== 'UNREGISTERED' && invoice.customerGstin.toUpperCase() !== 'URP') {
    if (!GSTIN_REGEX.test(invoice.customerGstin.trim().toUpperCase())) {
      warnings.push(`Customer GSTIN format is invalid (${invoice.customerGstin}).`);
    }
  }

  // 3. Invoice Number & Date
  if (!invoice.invoiceNumber) {
    warnings.push('Invoice Number is missing.');
  }
  if (!invoice.invoiceDate) {
    warnings.push('Invoice Date is missing.');
  }

  // 4. Totals & Tax Math Validation
  let calculatedTaxable = 0;
  let calculatedCgst = 0;
  let calculatedSgst = 0;
  let calculatedIgst = 0;

  invoice.lineItems.forEach((item, idx) => {
    calculatedTaxable += Number(item.taxableValue) || 0;
    calculatedCgst += Number(item.cgst) || 0;
    calculatedSgst += Number(item.sgst) || 0;
    calculatedIgst += Number(item.igst) || 0;

    const expectedTax = (Number(item.taxableValue) || 0) * ((Number(item.gstRate) || 0) / 100);
    const actualTax = (Number(item.cgst) || 0) + (Number(item.sgst) || 0) + (Number(item.igst) || 0);

    if (Math.abs(expectedTax - actualTax) > 1.5) {
      warnings.push(`Line ${idx + 1} tax amount (${actualTax.toFixed(2)}) doesn't match GST rate ${item.gstRate}% on taxable value (${expectedTax.toFixed(2)}).`);
    }
  });

  const totalCalculatedTax = calculatedCgst + calculatedSgst + calculatedIgst;
  const expectedGrandTotal = calculatedTaxable + totalCalculatedTax;

  if (Math.abs(expectedGrandTotal - (Number(invoice.invoiceTotal) || 0)) > 2.0) {
    warnings.push(`Invoice Total (${invoice.invoiceTotal}) does not match Taxable Value + Total Tax (${expectedGrandTotal.toFixed(2)}).`);
  }

  return warnings;
}
