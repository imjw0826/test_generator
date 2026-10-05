"use client";

import { useState } from "react";
import { PDF_INSPECTOR_STORAGE_KEY, getPdfInspectorEnabled } from "@/lib/api";

/** pdf-inspector 레이아웃 분석(글자 크기로 단원 제목 찾기, 스캔 페이지 판별)을 켜고 끈다. */
export default function PdfInspectorToggle() {
  const [enabled, setEnabled] = useState<boolean>(() => getPdfInspectorEnabled());

  function updateEnabled(nextEnabled: boolean) {
    setEnabled(nextEnabled);
    try {
      localStorage.setItem(PDF_INSPECTOR_STORAGE_KEY, nextEnabled ? "on" : "off");
    } catch {
      /* 저장소를 쓸 수 없으면 이번 화면에서만 적용 */
    }
  }

  return (
    <label
      className="flex shrink-0 cursor-pointer items-center gap-2"
      title="PDF를 분석할 때 pdf-inspector로 글자 크기를 보고 단원 제목과 스캔 페이지를 찾습니다"
    >
      <span className="text-label hidden sm:inline">레이아웃 분석</span>
      <input
        type="checkbox"
        role="switch"
        aria-label="pdf-inspector 레이아웃 분석"
        checked={enabled}
        onChange={(e) => updateEnabled(e.target.checked)}
        className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
      />
    </label>
  );
}
