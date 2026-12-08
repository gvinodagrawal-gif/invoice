import React, { useState, useRef, useEffect } from 'react';
import { InvoiceData, LineItem } from '../types';
import { validateInvoice } from '../utils/validation';
import { evaluateInvoiceItc } from '../utils/itcCompliance';
import { Upload, FileText, Trash2, Play, CheckCircle2, AlertCircle, Loader2, Plus, Camera, X } from 'lucide-react';

interface InvoiceUploadViewProps {
  invoices: InvoiceData[];
  setInvoices: React.Dispatch<React.SetStateAction<InvoiceData[]>>;
  onExtractionComplete: () => void;
}

export const InvoiceUploadView: React.FC<InvoiceUploadViewProps> = ({ invoices, setInvoices, onExtractionComplete }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState({ current: 0, total: 0 });
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (mediaStream) {
        mediaStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [mediaStream]);

  const openCamera = async () => {
    setCameraError(null);
    setShowCameraModal(true);
    setIsStreaming(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false
      });
      setMediaStream(stream);
      setIsStreaming(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error('Camera access error:', err);
      setCameraError('Camera live stream was blocked or restricted by browser security/iframe settings. You can use the native camera capture button below instead.');
      setIsStreaming(false);
    }
  };

  const closeCamera = () => {
    if (mediaStream) {
      mediaStream.getTracks().forEach(track => track.stop());
      setMediaStream(null);
    }
    setIsStreaming(false);
    setShowCameraModal(false);
  };

  const captureSnapshot = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);

    closeCamera();

    fetch(dataUrl)
      .then(res => res.blob())
      .then(blob => {
        const file = new File([blob], `Camera_Capture_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.jpg`, { type: 'image/jpeg' });
        handleFiles([file]);
      });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(Array.from(e.target.files));
    }
  };

  const handleFiles = (files: File[]) => {
    files.forEach((file) => {
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
        alert(`File ${file.name} is not supported. Please upload PDF, JPG, or PNG files.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const base64String = reader.result as string;
        const newInv: InvoiceData = {
          id: 'inv_' + Math.random().toString(36).substr(2, 9),
          fileName: file.name,
          fileSize: file.size,
          extractedAt: new Date().toISOString(),
          isTaxInvoice: true,
          supplierName: 'Pending Extraction',
          supplierGstin: '',
          supplierState: '',
          customerName: '',
          customerGstin: '',
          customerState: '',
          invoiceNumber: file.name.replace(/\.[^/.]+$/, ''),
          invoiceDate: new Date().toISOString().slice(0, 10),
          placeOfSupply: '',
          currency: 'INR',
          exchangeRate: 1,
          itcStatus: 'Eligible',
          itcReason: 'Eligible business supply under CGST Act Section 16',
          lineItems: [],
          totalTaxableValue: 0,
          totalCgst: 0,
          totalSgst: 0,
          totalIgst: 0,
          totalTax: 0,
          invoiceTotal: 0,
          status: 'pending',
          validationWarnings: []
        };

        (newInv as any)._fileData = base64String;
        (newInv as any)._mimeType = file.type;

        setInvoices(prev => [...prev, newInv]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeInvoice = (id: string) => {
    setInvoices(prev => prev.filter(inv => inv.id !== id));
  };

  const startExtraction = async () => {
    const pendingInvoices = invoices.filter(inv => inv.status === 'pending' || inv.status === 'error');
    if (pendingInvoices.length === 0) {
      alert('No pending invoices to extract. Please upload new invoices.');
      return;
    }

    setIsProcessing(true);
    setProcessingProgress({ current: 0, total: pendingInvoices.length });

    for (let i = 0; i < pendingInvoices.length; i++) {
      const inv = pendingInvoices[i];
      setProcessingProgress({ current: i + 1, total: pendingInvoices.length });

      setInvoices(prev => prev.map(item => item.id === inv.id ? { ...item, status: 'extracting' } : item));

      try {
        const fileData = (inv as any)._fileData;
        const mimeType = (inv as any)._mimeType || 'application/pdf';

        if (!fileData) {
          throw new Error('File payload missing');
        }

        const res = await fetch('/api/extract-invoice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileData, mimeType, fileName: inv.fileName })
        });

        const result = await res.json();
        if (!result.success) {
          throw new Error(result.error || 'Failed extraction');
        }

        const extracted = result.data;
        const lineItems: LineItem[] = (extracted.lineItems || []).map((li: any) => ({
          id: 'li_' + Math.random().toString(36).substr(2, 6),
          description: li.description || 'Item',
          hsnSacCode: li.hsnSacCode || '',
          natureOfSupply: li.natureOfSupply || '',
          quantity: Number(li.quantity) || 1,
          unit: li.unit || 'Nos',
          ratePerUnit: Number(li.ratePerUnit) || Number(li.taxableValue) || 0,
          taxableValue: Number(li.taxableValue) || 0,
          gstRate: Number(li.gstRate) || 18,
          cgst: Number(li.cgst) || 0,
          sgst: Number(li.sgst) || 0,
          igst: Number(li.igst) || 0,
          totalAmount: Number(li.totalAmount) || Number(li.taxableValue) || 0,
          itcStatus: li.itcStatus === 'Blocked' ? 'Blocked' : 'Eligible',
          itcSection: li.itcSection || '',
          itcReason: li.itcReason || ''
        }));

        const rawInv: InvoiceData = {
          ...inv,
          isTaxInvoice: extracted.isTaxInvoice ?? true,
          supplierName: extracted.supplierName || 'Unknown Supplier',
          supplierGstin: extracted.supplierGstin || '',
          supplierState: extracted.supplierState || '',
          customerName: extracted.customerName || '',
          customerGstin: extracted.customerGstin || '',
          customerState: extracted.customerState || '',
          invoiceNumber: extracted.invoiceNumber || inv.invoiceNumber,
          invoiceDate: extracted.invoiceDate || new Date().toISOString().slice(0, 10),
          placeOfSupply: extracted.placeOfSupply || '',
          currency: extracted.currency || 'INR',
          exchangeRate: Number(extracted.exchangeRate) || 1,
          natureOfSupply: extracted.natureOfSupply || '',
          itcStatus: extracted.itcStatus === 'Blocked' ? 'Blocked' : extracted.itcStatus === 'Partially Blocked' ? 'Partially Blocked' : 'Eligible',
          itcSection: extracted.itcSection || '',
          itcReason: extracted.itcReason || 'Eligible business supply under CGST Act Section 16',
          itcSources: Array.isArray(extracted.itcSources) ? extracted.itcSources : [],
          lineItems,
          totalTaxableValue: Number(extracted.totalTaxableValue) || lineItems.reduce((s: number, x: LineItem) => s + x.taxableValue, 0),
          totalCgst: Number(extracted.totalCgst) || lineItems.reduce((s: number, x: LineItem) => s + x.cgst, 0),
          totalSgst: Number(extracted.totalSgst) || lineItems.reduce((s: number, x: LineItem) => s + x.sgst, 0),
          totalIgst: Number(extracted.totalIgst) || lineItems.reduce((s: number, x: LineItem) => s + x.igst, 0),
          totalTax: Number(extracted.totalTax) || lineItems.reduce((s: number, x: LineItem) => s + x.cgst + x.sgst + x.igst, 0),
          invoiceTotal: Number(extracted.invoiceTotal) || lineItems.reduce((s: number, x: LineItem) => s + x.totalAmount, 0),
          notes: extracted.notes || '',
          status: 'extracted',
          validationWarnings: []
        };

        const updatedInv = evaluateInvoiceItc(rawInv, false);
        updatedInv.validationWarnings = validateInvoice(updatedInv);

        setInvoices(prev => prev.map(item => item.id === inv.id ? updatedInv : item));
      } catch (err: any) {
        console.error('Extraction error for', inv.fileName, err);
        setInvoices(prev => prev.map(item => item.id === inv.id ? {
          ...item,
          status: 'error',
          errorMessage: err.message || 'Extraction failed'
        } : item));
      }

      if (i < pendingInvoices.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 600));
      }
    }

    setIsProcessing(false);
    onExtractionComplete();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      {/* Upload & Camera Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="border-2 border-dashed rounded-3xl p-10 text-center transition-all border-slate-300 hover:border-indigo-500 bg-white shadow-sm"
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          multiple
          accept=".pdf,.jpg,.jpeg,.png"
          className="hidden"
        />
        <input
          type="file"
          ref={nativeCameraInputRef}
          onChange={handleFileSelect}
          accept="image/*"
          capture="environment"
          className="hidden"
        />

        <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-indigo-600 shadow-inner">
          <Upload className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-slate-900 mb-2">Upload or Capture Invoices</h3>
        <p className="text-sm text-slate-500 mb-6">Drag & drop files, browse files, or open live camera viewfinder</p>
        
        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center px-6 py-2.5 rounded-xl bg-indigo-600 text-white font-medium text-sm shadow-md hover:bg-indigo-700 transition-all"
          >
            <Plus className="w-4 h-4 mr-2" /> Browse Files
          </button>

          <button
            type="button"
            onClick={openCamera}
            className="inline-flex items-center px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-medium text-sm shadow-md hover:bg-emerald-700 transition-all"
          >
            <Camera className="w-4 h-4 mr-2" /> Take Photo from Camera
          </button>
        </div>
      </div>

      {/* Live Camera Viewfinder Modal */}
      {showCameraModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden p-6 text-white space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="font-bold text-base flex items-center">
                <Camera className="w-5 h-5 mr-2 text-emerald-400" /> Live Camera Viewfinder
              </h4>
              <button
                onClick={closeCamera}
                className="p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cameraError ? (
              <div className="bg-amber-500/10 border border-amber-500/20 text-amber-300 p-4 rounded-xl text-sm space-y-3">
                <p>{cameraError}</p>
                <button
                  type="button"
                  onClick={() => {
                    closeCamera();
                    nativeCameraInputRef.current?.click();
                  }}
                  className="w-full py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-semibold hover:bg-emerald-700 shadow-md flex items-center justify-center"
                >
                  <Camera className="w-4 h-4 mr-1.5" /> Use Native Camera / Device Capture Instead
                </button>
              </div>
            ) : (
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3] flex items-center justify-center shadow-inner">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className={`w-full h-full object-cover ${isStreaming ? 'block' : 'hidden'}`}
                />
                {!isStreaming && (
                  <div className="text-slate-400 flex flex-col items-center space-y-2">
                    <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
                    <p className="text-xs">Requesting camera access...</p>
                  </div>
                )}
              </div>
            )}

            <canvas ref={canvasRef} className="hidden" />

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <button
                onClick={closeCamera}
                className="px-5 py-2.5 bg-slate-800 text-slate-300 rounded-xl text-sm font-medium hover:bg-slate-700"
              >
                Cancel
              </button>
              {isStreaming && (
                <button
                  onClick={captureSnapshot}
                  className="inline-flex items-center px-6 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 shadow-lg shadow-emerald-600/30"
                >
                  <Camera className="w-4 h-4 mr-2" /> Capture Snapshot
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Invoice Queue Section */}
      {invoices.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
            <div>
              <h3 className="font-bold text-slate-900">Uploaded Invoices Queue ({invoices.length})</h3>
              <p className="text-xs text-slate-500">Review files and click "Start Extraction" to run AI OCR</p>
            </div>
            <button
              onClick={startExtraction}
              disabled={isProcessing}
              className={`inline-flex items-center px-5 py-2.5 rounded-xl text-white font-semibold text-sm shadow-md transition-all ${
                isProcessing ? 'bg-indigo-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/30'
              }`}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Extracting ({processingProgress.current}/{processingProgress.total})...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" /> Start Extraction
                </>
              )}
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {invoices.map((inv) => (
              <div key={inv.id} className="px-6 py-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                <div className="flex items-center space-x-4">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900">{inv.fileName}</h4>
                    <p className="text-xs text-slate-500">
                      {Math.round(inv.fileSize / 1024)} KB • Inv #: {inv.invoiceNumber}
                      {inv.status === 'extracted' && ` • Supplier: ${inv.supplierName} • Total: ₹${inv.invoiceTotal}`}
                    </p>
                    {inv.status === 'error' && inv.errorMessage && (
                      <p className="text-xs text-rose-600 mt-0.5">{inv.errorMessage}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-4">
                  {inv.status === 'pending' && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                      Ready to Extract
                    </span>
                  )}
                  {inv.status === 'extracting' && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 animate-pulse">
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" /> Extracting...
                    </span>
                  )}
                  {inv.status === 'extracted' && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3 mr-1" /> Extracted
                    </span>
                  )}
                  {inv.status === 'error' && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200" title={inv.errorMessage}>
                      <AlertCircle className="w-3 h-3 mr-1" /> Error
                    </span>
                  )}

                  <button
                    onClick={() => removeInvoice(inv.id)}
                    className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-all"
                    title="Remove invoice"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
