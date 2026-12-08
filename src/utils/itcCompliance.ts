import { InvoiceData, LineItem, ItcInvoiceStatus, ItcLineStatus } from '../types';
import { GSTIN_REGEX } from './validation';

interface RuleMatch {
  status: ItcLineStatus;
  section: string;
  reason: string;
  natureOfSupply?: string;
}

const SEC_17_5_LINE_RULES: Array<{
  section: string;
  nature: string;
  reason: string;
  hsnSacPrefixes?: string[];
  keywords: RegExp;
  excludeKeywords?: RegExp;
}> = [
  {
    section: 'Section 17(5)(b)(i)',
    nature: 'Food, Beverages & Outdoor Catering',
    reason: 'Blocked under Sec 17(5)(b)(i) — Food, beverages & outdoor catering (unless for outward supply of same category or statutory mandate)',
    hsnSacPrefixes: ['99633', '2106', '2201', '2202', '2203', '2204', '2205', '2206', '2207', '2208', '1905'],
    keywords: /\b(food|beverages?|catering|outdoor catering|restaurant|cafe|coffee|tea|snacks|lunch|dinner|breakfast|meals?|buffet|banquet|bakery|swiggy|zomato|refreshments?|mineral water|soft drinks?|liquor|alcohol)\b/i,
    excludeKeywords: /\b(room tariff|room rent|accommodation|lodging|hotel stay|conference hall)\b/i
  },
  {
    section: 'Section 17(5)(a)',
    nature: 'Motor Vehicles / Vessels / Aircraft',
    reason: 'Blocked under Sec 17(5)(a)/(aa) — Motor vehicle (<=13 seats), vessel or aircraft (unless for further supply, passenger transport, or training)',
    hsnSacPrefixes: ['8703', '8711', '8802', '8901', '8903'],
    keywords: /\b(passenger car|sedan|suv|hatchback|motor car|two wheeler|motorcycle|scooter|yacht|pleasure vessel|private aircraft)\b/i,
    excludeKeywords: /\b(goods transport|truck|lorry|commercial cargo|freight)\b/i
  },
  {
    section: 'Section 17(5)(b)(i)',
    nature: 'Renting / Hiring of Motor Vehicles, Vessels or Aircraft',
    reason: 'Blocked under Sec 17(5)(b)(i) — Leasing, renting or hiring of motor vehicles, vessels or aircraft',
    hsnSacPrefixes: ['996601', '996412'],
    keywords: /\b(rent[- ]?a[- ]?cab|car rental|cab hire|taxi|uber|ola|chauffeur|vehicle hire|car hire|cab charges|leasing of motor vehicle)\b/i,
    excludeKeywords: /\b(goods transport|gta|freight|courier|logistics)\b/i
  },
  {
    section: 'Section 17(5)(ab)',
    nature: 'Motor Vehicle Insurance, Repair & Maintenance',
    reason: 'Blocked under Sec 17(5)(ab) — General insurance, servicing, repair & maintenance of ineligible motor vehicles',
    hsnSacPrefixes: ['998714', '997134'],
    keywords: /\b(car insurance|motor insurance|vehicle insurance|car repair|car servicing|vehicle maintenance|auto servicing|garage charges)\b/i,
    excludeKeywords: /\b(truck|goods carrier|commercial goods vehicle)\b/i
  },
  {
    section: 'Section 17(5)(b)(i)',
    nature: 'Beauty, Health Services, Life & Health Insurance',
    reason: 'Blocked under Sec 17(5)(b)(i) — Beauty treatment, health services, cosmetic surgery, life or health insurance',
    hsnSacPrefixes: ['999721', '999722', '9993', '997131', '997132'],
    keywords: /\b(beauty treatment|salon|spa|cosmetic surgery|plastic surgery|health services|medical checkup|hospital|clinic|mediclaim|health insurance|life insurance|term insurance)\b/i
  },
  {
    section: 'Section 17(5)(b)(ii)',
    nature: 'Club, Health & Fitness Membership',
    reason: 'Blocked under Sec 17(5)(b)(ii) — Membership of a club, health and fitness centre',
    hsnSacPrefixes: ['999723', '99965'],
    keywords: /\b(club membership|gym|fitness centre|health club|country club|golf club|sports club|recreation club)\b/i
  },
  {
    section: 'Section 17(5)(b)(iii)',
    nature: 'Employee Vacation / Leave Travel Benefits (LTC)',
    reason: 'Blocked under Sec 17(5)(b)(iii) — Travel benefits extended to employees on vacation (LTC/holiday package)',
    keywords: /\b(leave travel|ltc|home travel concession|employee vacation|holiday package|leisure tour|sightseeing)\b/i
  },
  {
    section: 'Section 17(5)(c) & (d)',
    nature: 'Works Contract / Immovable Property Construction',
    reason: 'Blocked under Sec 17(5)(c)/(d) — Works contract or construction of immovable property (other than plant & machinery)',
    hsnSacPrefixes: ['9954'],
    keywords: /\b(works contract|civil construction|building construction|immovable property|capitalized renovation|civil work|masonry|construction of building)\b/i,
    excludeKeywords: /\b(plant and machinery|plant & machinery|software|annual maintenance|amc)\b/i
  },
  {
    section: 'Section 17(5)(fa)',
    nature: 'Corporate Social Responsibility (CSR)',
    reason: 'Blocked under Sec 17(5)(fa) — Goods/services received for CSR obligations under Sec 135 of Companies Act, 2013',
    keywords: /\b(csr|corporate social responsibility|section 135)\b/i
  },
  {
    section: 'Section 17(5)(g) & (h)',
    nature: 'Personal Consumption / Gifts / Free Samples / Lost Goods',
    reason: 'Blocked under Sec 17(5)(g)/(h) — Personal consumption, gifts, free samples, or lost/stolen/written-off goods',
    keywords: /\b(personal consumption|personal use|diwali gift|gift hamper|corporate gift|free sample|complimentary gift|written off|stolen|destroyed)\b/i
  },
  {
    section: 'Section 17(5)(e)',
    nature: 'Composition Scheme Supply',
    reason: 'Blocked under Sec 17(5)(e) — Supply on which tax is paid under Composition Levy (Sec 10)',
    keywords: /\b(composition scheme|composition taxable person|composition levy)\b/i
  },
  {
    section: 'Section 17(5)(i)',
    nature: 'Tax Paid u/s 74, 129 or 130',
    reason: 'Blocked under Sec 17(5)(i) — Tax paid pursuant to fraud, detention, seizure or confiscation (Sec 74/129/130)',
    keywords: /\b(section 74|section 129|section 130|confiscation|seizure penalty)\b/i
  }
];

function checkLineItemRules(item: LineItem): RuleMatch | null {
  const hsn = (item.hsnSacCode || '').replace(/\s+/g, '').trim();
  const desc = `${item.description || ''} ${item.natureOfSupply || ''}`.trim();

  for (const rule of SEC_17_5_LINE_RULES) {
    if (rule.excludeKeywords && rule.excludeKeywords.test(desc)) {
      continue;
    }

    const hsnMatched = rule.hsnSacPrefixes?.some(prefix => hsn.startsWith(prefix)) ?? false;
    const kwMatched = rule.keywords.test(desc);

    if (hsnMatched || kwMatched) {
      return {
        status: 'Blocked',
        section: rule.section,
        reason: rule.reason,
        natureOfSupply: rule.nature
      };
    }
  }

  return null;
}

export function evaluateInvoiceItc(invoice: InvoiceData, preserveManualOverride = false): InvoiceData {
  const rateMul = invoice.exchangeRate || 1;
  const supGstin = (invoice.supplierGstin || '').trim().toUpperCase();
  const custGstin = (invoice.customerGstin || '').trim().toUpperCase();
  const notesText = (invoice.notes || '').trim();

  const totalInvoiceTax = (invoice.totalTax || 0) * rateMul;
  const hasValidSupplierGstin = GSTIN_REGEX.test(supGstin);
  const hasValidCustomerGstin = GSTIN_REGEX.test(custGstin);

  // Invoice-level Section 16(2) & Rule 36 documentary / registration checks
  let docBlockReason: string | null = null;
  let docBlockSection = 'Section 16(2) & Rule 36';

  if (!invoice.isTaxInvoice) {
    docBlockReason = 'Blocked under Sec 16(2)(a) & Rule 36(1) — Document is not a valid GST Tax Invoice (e.g. Bill of Supply / Proforma / Commercial Invoice)';
  } else if (!hasValidSupplierGstin) {
    docBlockReason = supGstin
      ? `Blocked under Sec 16(2)(a) & Rule 36 — Invalid Supplier GSTIN format (${supGstin})`
      : 'Blocked under Sec 16(2)(a) & Rule 36 — Missing Supplier GSTIN on invoice';
  } else if (totalInvoiceTax <= 0) {
    docBlockSection = 'Section 16(1) / Nil GST';
    docBlockReason = invoice.currency && invoice.currency.toUpperCase() !== 'INR'
      ? `No Indian GST / IGST charged on foreign currency (${invoice.currency}) invoice without Bill of Entry`
      : 'No GST charged on invoice (0% / Nil-rated / Exempt supply)';
  } else if (!hasValidCustomerGstin) {
    docBlockSection = 'Section 16(2)(aa) & Rule 36(4)';
    docBlockReason = custGstin
      ? `Blocked under Sec 16(2)(aa) — Invalid Buyer/Customer GSTIN (${custGstin}); will not reflect in GSTR-2B`
      : 'Blocked under Sec 16(2)(aa) & Rule 36(4) — Buyer GSTIN missing (B2C invoice does not flow to GSTR-2B)';
  } else if (
    hasValidSupplierGstin &&
    hasValidCustomerGstin &&
    supGstin.slice(0, 2) !== custGstin.slice(0, 2) &&
    ((invoice.totalCgst || 0) > 0 || (invoice.totalSgst || 0) > 0)
  ) {
    docBlockSection = 'Section 16 & IGST Sec 12(3)';
    docBlockReason = `Blocked — Cross-state CGST/SGST mismatch (Supplier state ${supGstin.slice(0, 2)} vs Buyer state ${custGstin.slice(0, 2)}); CGST/SGST of another state cannot be claimed`;
  } else if (/\b(composition scheme|composition taxable person|composition levy)\b/i.test(notesText)) {
    docBlockSection = 'Section 17(5)(e)';
    docBlockReason = 'Blocked under Sec 17(5)(e) — Supplier opted for Composition Scheme';
  }

  let eligibleItcAmount = 0;
  let blockedItcAmount = 0;

  const evaluatedLineItems: LineItem[] = invoice.lineItems.map((li) => {
    const lineTaxInr = ((Number(li.cgst) || 0) + (Number(li.sgst) || 0) + (Number(li.igst) || 0)) * rateMul;

    if (docBlockReason) {
      blockedItcAmount += lineTaxInr;
      return {
        ...li,
        itcStatus: 'Blocked',
        itcSection: docBlockSection,
        itcReason: docBlockReason
      };
    }

    const ruleMatch = checkLineItemRules(li);
    if (ruleMatch) {
      blockedItcAmount += lineTaxInr;
      return {
        ...li,
        natureOfSupply: li.natureOfSupply || ruleMatch.natureOfSupply,
        itcStatus: 'Blocked',
        itcSection: ruleMatch.section,
        itcReason: ruleMatch.reason
      };
    }

    // Preserve AI's Sec 17(5) block if AI caught a contextual block (e.g. gift/personal/works contract/CSR)
    if (li.itcStatus === 'Blocked') {
      blockedItcAmount += lineTaxInr;
      return {
        ...li,
        itcStatus: 'Blocked',
        itcSection: li.itcSection || 'Section 17(5)',
        itcReason: li.itcReason || 'Blocked under CGST Act Section 17(5)'
      };
    }

    eligibleItcAmount += lineTaxInr;
    return {
      ...li,
      itcStatus: 'Eligible',
      itcSection: li.itcSection || 'Section 16(1)',
      itcReason: li.itcReason || 'Eligible business input/service under CGST Act Sec 16(1)'
    };
  });

  // Fallback if invoice has tax but no line items
  if (evaluatedLineItems.length === 0 && totalInvoiceTax > 0) {
    if (docBlockReason || (preserveManualOverride && invoice.itcStatus === 'Blocked')) {
      blockedItcAmount = totalInvoiceTax;
    } else {
      eligibleItcAmount = totalInvoiceTax;
    }
  }

  // Respect manual invoice-level override when user explicitly edited itcStatus in modal
  if (preserveManualOverride && invoice.itcStatus === 'Blocked' && !docBlockReason) {
    blockedItcAmount = totalInvoiceTax;
    eligibleItcAmount = 0;
  }

  let finalStatus: ItcInvoiceStatus = 'Eligible';
  let finalSection = 'Section 16(1)';
  let finalReason = invoice.itcReason || 'Eligible business supply under CGST Act Sec 16(1)';

  if (docBlockReason) {
    finalStatus = 'Blocked';
    finalSection = docBlockSection;
    finalReason = docBlockReason;
  } else if (preserveManualOverride && invoice.itcStatus === 'Blocked') {
    finalStatus = 'Blocked';
    finalSection = invoice.itcSection || 'Section 17(5)';
    finalReason = invoice.itcReason || 'Manually marked as Blocked under Section 17(5)';
  } else {
    const blockedLines = evaluatedLineItems.filter(li => li.itcStatus === 'Blocked');
    const eligibleLines = evaluatedLineItems.filter(li => li.itcStatus === 'Eligible');

    if (blockedLines.length > 0 && eligibleLines.length > 0) {
      finalStatus = 'Partially Blocked';
      const sections = Array.from(new Set(blockedLines.map(l => l.itcSection).filter(Boolean))).join(', ');
      finalSection = sections || 'Section 17(5)';
      finalReason = `Mixed invoice: ${eligibleLines.length} item(s) Eligible; ${blockedLines.length} item(s) Blocked (${blockedLines[0].itcReason})`;
    } else if (blockedLines.length > 0) {
      finalStatus = 'Blocked';
      finalSection = blockedLines[0].itcSection || 'Section 17(5)';
      finalReason = blockedLines[0].itcReason || 'Blocked under CGST Act Section 17(5)';
    } else if (invoice.itcStatus === 'Blocked' && !preserveManualOverride) {
      // AI flagged invoice-level Section 17(5) block even if line keywords didn't match
      finalStatus = 'Blocked';
      finalSection = invoice.itcSection || 'Section 17(5)';
      finalReason = invoice.itcReason || 'Blocked under CGST Act Section 17(5)';
      blockedItcAmount = totalInvoiceTax;
      eligibleItcAmount = 0;
    } else {
      finalStatus = 'Eligible';
      finalSection = 'Section 16(1)';
      finalReason = eligibleLines[0]?.itcReason || invoice.itcReason || 'Eligible business expense under CGST Act Sec 16(1)';
    }
  }

  const derivedNature =
    invoice.natureOfSupply ||
    Array.from(new Set(evaluatedLineItems.map(l => l.natureOfSupply).filter(Boolean))).join(', ') ||
    evaluatedLineItems[0]?.description ||
    'Business Goods / Services';

  return {
    ...invoice,
    natureOfSupply: derivedNature,
    itcStatus: finalStatus,
    itcSection: finalSection,
    itcReason: finalReason,
    eligibleItcAmount: Number(eligibleItcAmount.toFixed(2)),
    blockedItcAmount: Number(blockedItcAmount.toFixed(2)),
    lineItems: evaluatedLineItems
  };
}
