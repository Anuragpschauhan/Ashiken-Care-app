/* Web vs Android differences: printing/PDF and saving files.
   On the web we use the browser's own Print → Save as PDF. Inside the
   Android app there is no print dialog, so we render the plan to a PDF and
   open the share sheet (WhatsApp, Drive, email, printer apps…). */
import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";

export const isNative = () => Capacitor.isNativePlatform();

/* Android back button: screens can claim it while something is open on top
   (a saved plan being viewed, a dialog). The most recently opened wins;
   when none is open, the app's normal "go back a screen" runs. */
const backHandlers = [];
export function handleBackOverride() {
  const top = backHandlers[backHandlers.length - 1];
  if (!top) return false;
  top.current();
  return true;
}
export function useBackHandler(active, onBack) {
  const ref = useRef(onBack);
  ref.current = onBack;
  useEffect(() => {
    if (!active) return;
    backHandlers.push(ref);
    return () => { const i = backHandlers.lastIndexOf(ref); if (i >= 0) backHandlers.splice(i, 1); };
  }, [active]);
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

async function shareFile(filename, base64, title) {
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const { Share } = await import("@capacitor/share");
  const written = await Filesystem.writeFile({ path: filename, data: base64, directory: Directory.Cache });
  await Share.share({ title, files: [written.uri], dialogTitle: title });
}

export async function exportPlanPdf(element, filename) {
  // window.__ASHIKEN_PDF_TEST lets the automated tests exercise the Android PDF path in a browser.
  const testMode = typeof window !== "undefined" && window.__ASHIKEN_PDF_TEST;
  if (!isNative() && !testMode) { window.print(); return; }
  const html2pdf = (await import("html2pdf.js")).default;
  element.classList.add("pdf-mode");
  try {
    const blob = await html2pdf().set({
      margin: [8, 8, 10, 8],
      filename,
      image: { type: "jpeg", quality: 0.9 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css", "legacy"], after: ".print-page", avoid: ".avoid-break" },
      enableLinks: true,
    }).from(element).outputPdf("blob");
    if (testMode) { window.__ASHIKEN_PDF_TEST(blob); return; }
    await shareFile(filename, await blobToBase64(blob), "Exercise plan");
  } finally {
    element.classList.remove("pdf-mode");
  }
}

export async function saveTextFile(filename, text, mime = "text/csv") {
  if (isNative()) {
    const b64 = btoa(unescape(encodeURIComponent(text)));
    await shareFile(filename, b64, filename);
    return;
  }
  const blob = new Blob([text], { type: mime + ";charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function toCSV(rows, columns) {
  const esc = (v) => {
    if (v == null) return "";
    const s = Array.isArray(v) ? v.join("; ") : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const head = columns.map((c) => esc(c.label)).join(",");
  const body = rows.map((r) => columns.map((c) => esc(c.get(r))).join(",")).join("\n");
  return "﻿" + head + "\n" + body; // BOM so Excel opens Hindi/Marathi names correctly
}
