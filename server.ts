import express from 'express';
import { fileURLToPath } from 'url';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, Type, Schema } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: apiKey || 'dummy-key',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const invoiceSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    isTaxInvoice: { type: Type.BOOLEAN, description: 'True ONLY if document is an Indian GST Tax Invoice (not Bill of Supply, Proforma, Commercial Invoice, or Foreign Receipt)' },
    supplierName: { type: Type.STRING, description: 'Name of the supplier/vendor' },
    supplierGstin: { type: Type.STRING, description: '15 character Indian GSTIN of supplier if present, else empty string' },
    supplierState: { type: Type.STRING, description: 'State of supplier' },
    customerName: { type: Type.STRING, description: 'Name of the buyer/customer' },
    customerGstin: { type: Type.STRING, description: '15 character Indian GSTIN of customer/recipient if present, else empty string' },
    customerState: { type: Type.STRING, description: 'State of customer/buyer' },
    invoiceNumber: { type: Type.STRING, description: 'Invoice number / bill number' },
    invoiceDate: { type: Type.STRING, description: 'Invoice date in YYYY-MM-DD format' },
    placeOfSupply: { type: Type.STRING, description: 'Place of Supply (State name)' },
    currency: { type: Type.STRING, description: 'Currency code, e.g. INR, USD, EUR, AED' },
    exchangeRate: { type: Type.NUMBER, description: 'Exchange rate to INR if foreign currency, else 1' },
    natureOfSupply: { type: Type.STRING, description: 'Concise overall nature of goods or services supplied (e.g. Air Travel, Hotel Accommodation & Food, IT Software, Car Rental, Civil Works Contract)' },
    itcStatus: { type: Type.STRING, description: 'Must be one of: Eligible, Blocked, Partially Blocked' },
    itcSection: { type: Type.STRING, description: 'Applicable CGST Act section, e.g. Section 16(1), Section 17(5)(b)(i), Section 17(5)(a), Section 16(2)(a)' },
    itcReason: { type: Type.STRING, description: 'Short statutory reason for ITC eligibility or block under CGST Act, 2017 & CGST Rules, 2017' },
    lineItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING, description: 'Description of item or service' },
          hsnSacCode: { type: Type.STRING, description: 'HSN or SAC code (e.g. 9983 or 8517)' },
          natureOfSupply: { type: Type.STRING, description: 'Specific category of goods or service for this line item' },
          quantity: { type: Type.NUMBER, description: 'Quantity' },
          unit: { type: Type.STRING, description: 'Unit of measure (e.g. Nos, Kgs, Hours)' },
          ratePerUnit: { type: Type.NUMBER, description: 'Unit price' },
          taxableValue: { type: Type.NUMBER, description: 'Taxable value in invoice currency' },
          gstRate: { type: Type.NUMBER, description: 'GST rate percentage (0, 5, 12, 18, 28, 40)' },
          cgst: { type: Type.NUMBER, description: 'CGST amount' },
          sgst: { type: Type.NUMBER, description: 'SGST/UTGST amount' },
          igst: { type: Type.NUMBER, description: 'IGST amount' },
          totalAmount: { type: Type.NUMBER, description: 'Line total including tax' },
          itcStatus: { type: Type.STRING, description: 'Eligible or Blocked for this line item under CGST Act Sec 16 & 17(5)' },
          itcSection: { type: Type.STRING, description: 'CGST Act section for this line item, e.g. Section 16(1) or Section 17(5)(b)(i)' },
          itcReason: { type: Type.STRING, description: 'Short statutory reason for this line item' }
        },
        required: ['description', 'taxableValue', 'gstRate', 'totalAmount', 'itcStatus', 'itcSection', 'itcReason']
      }
    },
    totalTaxableValue: { type: Type.NUMBER, description: 'Total taxable value across items' },
    totalCgst: { type: Type.NUMBER, description: 'Total CGST amount' },
    totalSgst: { type: Type.NUMBER, description: 'Total SGST/UTGST amount' },
    totalIgst: { type: Type.NUMBER, description: 'Total IGST amount' },
    totalTax: { type: Type.NUMBER, description: 'Total Indian GST amount (CGST+SGST+IGST)' },
    invoiceTotal: { type: Type.NUMBER, description: 'Grand total of the invoice' },
    notes: { type: Type.STRING, description: 'Any payment terms, composition levy note, or remarks' }
  },
  required: ['isTaxInvoice', 'supplierName', 'invoiceNumber', 'invoiceDate', 'invoiceTotal', 'lineItems', 'natureOfSupply', 'itcStatus', 'itcSection', 'itcReason']
};

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: any;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      const status = err?.status || err?.code;
      const msg = String(err?.message || '');
      const isRetryable = status === 429 || status === 503 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('UNAVAILABLE');
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      await sleep(1500 * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

// Cache official CBIC/GST Section 17(5) search grounding sources once per server session to save API quota
let cachedOfficialSources: Array<{ title: string; uri: string }> | null = null;
let cachedOfficialBrief = '';

async function getOfficialGstGuidance(): Promise<{ brief: string; sources: Array<{ title: string; uri: string }> }> {
  if (cachedOfficialSources !== null) {
    return { brief: cachedOfficialBrief, sources: cachedOfficialSources };
  }
  try {
    const searchResp = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: 'Summarize key blocked credit clauses under Section 17(5) and eligibility under Section 16 of CGST Act 2017 and Rule 36 of CGST Rules 2017 from official sources site:cbic.gov.in OR site:gst.gov.in.',
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const sources: Array<{ title: string; uri: string }> = [];
    const seen = new Set<string>();
    const chunks = searchResp.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (Array.isArray(chunks)) {
      chunks.forEach((c: any) => {
        if (c?.web?.uri && !seen.has(c.web.uri)) {
          seen.add(c.web.uri);
          sources.push({ title: c.web.title || c.web.uri, uri: c.web.uri });
        }
      });
    }

    cachedOfficialBrief = (searchResp.text || '').slice(0, 1500);
    cachedOfficialSources = sources.slice(0, 5);
    return { brief: cachedOfficialBrief, sources: cachedOfficialSources };
  } catch {
    // Gracefully skip optional grounding cache if quota is tight; do not fail extraction
    return { brief: '', sources: [] };
  }
}

app.post('/api/extract-invoice', async (req, res) => {
  try {
    const { fileData, mimeType, fileName } = req.body;
    if (!fileData) {
      return res.status(400).json({ error: 'No file data provided' });
    }

    if (!apiKey) {
      return res.status(500).json({ 
        error: 'GEMINI_API_KEY is not configured on the server. Please configure it in the Settings > Secrets panel.' 
      });
    }

    const cleanBase64 = fileData.replace(/^data:[^;]+;base64,/, '');
    const imagePart = {
      inlineData: {
        data: cleanBase64,
        mimeType: mimeType || 'application/pdf'
      }
    };

    const { brief, sources } = await getOfficialGstGuidance();

    const prompt = `You are an expert Indian GST accounting data extraction and CGST compliance engine. Analyze this document (${fileName || 'document'}) and extract all fields accurately for Tally, Zoho Books, and Marg ERP compatibility, AND evaluate Input Tax Credit (ITC) eligibility per line item and for the whole invoice.

${brief ? `Official CBIC / GST Reference Summary:\n${brief}\n` : ''}
CRITICAL EXTRACTION & CGST ACT (2017) SECTIONS 16 & 17(5) / CGST RULES (2017) AUDIT RULES:
1. Document Validity (Sec 16(2)(a) & Rule 36):
   - Set isTaxInvoice to true ONLY if it is a valid Indian GST Tax Invoice (not a Bill of Supply, Proforma Invoice, Commercial Invoice, or foreign receipt without Indian GST).
   - Extract exact 15-character Supplier GSTIN and Customer/Recipient GSTIN if shown (leave empty string if absent).
   - If foreign currency or no Indian GST is charged, set cgst/sgst/igst/totalTax to 0.
   - If it is not a valid Tax Invoice, lacks Supplier GSTIN, lacks Customer/Buyer GSTIN (B2C invoice not flowing to GSTR-2B), or charges CGST+SGST of another state than the buyer's GSTIN state, mark ITC as "Blocked" with the exact Section 16(2)/Rule 36 reason.
2. Line-Item-Wise Section 17(5) Blocked Credit Check:
   - Evaluate EACH line item individually based on its HSN/SAC code and description:
     - Sec 17(5)(a)/(aa)/(ab): Motor vehicles (<=13 seats), vessels, aircraft, and their general insurance, repair, and servicing -> Blocked (unless goods transport, passenger transport business, further supply, or driving training).
     - Sec 17(5)(b)(i): Food & beverages, outdoor catering, beauty treatment, health services, cosmetic/plastic surgery, life/health insurance, leasing/renting/hiring of motor vehicles/vessels/aircraft (e.g. cab/car rental) -> Blocked. Note: Hotel Room Accommodation (SAC 996311) is Eligible u/s 16(1) if valid B2B GSTIN & same state, whereas Restaurant/Food (SAC 996331) on the same bill is Blocked u/s 17(5)(b)(i)!
     - Sec 17(5)(b)(ii): Club, health & fitness centre membership -> Blocked.
     - Sec 17(5)(b)(iii): Employee vacation travel benefits (LTC) -> Blocked. (Official business air/rail travel with valid B2B GSTIN Tax Invoice is Eligible u/s 16(1)).
     - Sec 17(5)(c)/(d): Works contract / construction of immovable property (other than plant & machinery) -> Blocked.
     - Sec 17(5)(e): Composition Scheme supply -> Blocked.
     - Sec 17(5)(fa): Corporate Social Responsibility (CSR) u/s 135 Companies Act -> Blocked.
     - Sec 17(5)(g)/(h): Personal consumption, gifts, free samples, lost/stolen/written-off goods -> Blocked.
     - Sec 17(5)(i): Tax paid u/s 74, 129, 130 -> Blocked.
   - If some line items are Eligible and some are Blocked, set invoice-level itcStatus to "Partially Blocked".

Return clean JSON strictly matching the schema.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: { parts: [imagePart, { text: prompt }] },
        config: {
          responseMimeType: 'application/json',
          responseSchema: invoiceSchema,
          temperature: 0.1
        }
      })
    );

    const text = response.text;
    if (!text) {
      throw new Error('No response generated from Gemini model');
    }

    const parsedData = JSON.parse(text);
    parsedData.itcSources = sources;
    return res.json({ success: true, data: parsedData });
  } catch (err: any) {
    console.error('Invoice extraction error:', err);
    const status = err?.status || err?.code;
    const msg = String(err?.message || '');
    if (status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      return res.status(429).json({
        success: false,
        error: 'Gemini API rate limit or quota exceeded (429). Please wait a moment before retrying, or select a billing-enabled API key in Settings > Secrets.'
      });
    }
    return res.status(500).json({ success: false, error: msg || 'Failed to extract invoice' });
  }
});

// Setup Vite middleware in development or serve static in production
if (process.env.NODE_ENV !== 'production') {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.resolve(__dirname, 'dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

const PORT = process.env.PORT || 3000;
app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
