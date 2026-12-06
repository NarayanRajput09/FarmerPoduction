import React, { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Printer, X } from "lucide-react";
import { Booking } from "../../types";
import { StatusBadge } from "./StatusBadge";

interface QRTokenModalProps {
  booking: Booking | null;
  onClose: () => void;
}

export const QRTokenModal: React.FC<QRTokenModalProps> = ({ booking, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!booking || !booking.digital_token) return null;

  const token = booking.digital_token;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(token.qr_payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-forest-700 text-white no-print">
          <div>
            <h3 className="font-bold text-base">Digital Mandi Entry Token</h3>
            <p className="text-xs text-forest-100">{booking.booking_code}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-forest-600 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 mb-3">
            <span className="text-2xl font-extrabold tracking-tight text-forest-700 dark:text-forest-400">
              {token.token_number}
            </span>
            <StatusBadge status={booking.status} />
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
            <QRCodeSVG value={token.qr_payload} size={184} level="M" includeMargin={false} />
          </div>

          <div className="w-full mt-5 space-y-2 text-left text-xs bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Farmer</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {booking.farmer_name}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Procurement Centre</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-right">
                {booking.centre_name}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Crop & Quantity</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {booking.crop_name} • {booking.estimated_quantity_quintals} Qtl
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Date & Slot</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {booking.booking_date} ({booking.start_time} - {booking.end_time})
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Token Valid</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {token.is_valid ? "Active" : "Consumed / Expired"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full mt-5 no-print">
            <button
              onClick={handleCopy}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copied QR Payload" : "Copy QR Payload"}
            </button>
            <button
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold bg-forest-700 text-white hover:bg-forest-800 transition-colors"
            >
              <Printer className="w-4 h-4" />
              Print Pass
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
