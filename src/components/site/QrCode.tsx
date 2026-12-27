import { makeQr, qrSvgPath } from "@/lib/qr";

/**
 * QR code as inline SVG, made while the page is built (no script in the browser, no external service).
 * Dark modules on a white square, so it scans in dark mode too.
 */
export function QrCode({ url, label, className = "" }: { url: string; label: string; className?: string }) {
  const { d, size } = qrSvgPath(makeQr(url));
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={`aspect-square rounded-xl bg-white ${className}`}
    >
      <path d={d} fill="#000" />
    </svg>
  );
}
