"use client";

import { qrMatrix } from "@/lib/qr";

export function QrCode({ text, label }: { text: string; label: string }) {
  const matrix = qrMatrix(text);
  const quiet = 4;
  const size = matrix.length + quiet * 2;
  const dark: { x: number; y: number }[] = [];
  matrix.forEach((row, y) => {
    row.forEach((on, x) => {
      if (on) {
        dark.push({ x: x + quiet, y: y + quiet });
      }
    });
  });

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      className="size-44 shrink-0 rounded-md bg-white"
    >
      <rect width={size} height={size} fill="#ffffff" />
      {dark.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x}
          y={cell.y}
          width={1}
          height={1}
          fill="#121418"
        />
      ))}
    </svg>
  );
}
