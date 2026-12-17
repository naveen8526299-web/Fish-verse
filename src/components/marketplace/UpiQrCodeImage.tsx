"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function UpiQrCodeImage({
  value,
  size = 188,
  alt = "UPI Payment QR Code",
}: {
  value: string;
  size?: number;
  alt?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: { dark: "#0F2942", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-2xl bg-slate-100 text-[11px] font-semibold text-slate-500"
      >
        Generating QR...
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt={alt}
      className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
    />
  );
}
