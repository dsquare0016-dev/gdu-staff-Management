import React from "react";

export function QRCode({ value, size = 120 }: { value: string; size?: number }) {
  // Generate a deterministic 21x21 grid for QR version 1
  const grid: boolean[][] = [];
  const dimension = 21;

  // Seed hash function from value string
  let seed = 0;
  for (let i = 0; i < value.length; i++) {
    seed = (seed << 5) - seed + value.charCodeAt(i);
    seed |= 0;
  }

  const random = () => {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  };

  // Finders: top-left, top-right, bottom-left
  const isFinder = (r: number, c: number) => {
    if (r < 7 && c < 7) return true; // Top-left
    if (r < 7 && c >= dimension - 7) return true; // Top-right
    if (r >= dimension - 7 && c < 7) return true; // Bottom-left
    return false;
  };

  const isFinderFilled = (r: number, c: number) => {
    let row = r;
    let col = c;
    if (r < 7 && c >= dimension - 7) {
      col = c - (dimension - 7);
    } else if (r >= dimension - 7 && c < 7) {
      row = r - (dimension - 7);
    }
    // Outer border (solid), inner border (hollow), center (solid)
    if (row === 0 || row === 6 || col === 0 || col === 6) return true;
    if (row === 1 || row === 5 || col === 1 || col === 5) return false;
    return true;
  };

  for (let r = 0; r < dimension; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < dimension; c++) {
      if (isFinder(r, c)) {
        row.push(isFinderFilled(r, c));
      } else {
        // Timing patterns
        if (r === 6 || c === 6) {
          row.push((r === 6 ? c : r) % 2 === 0);
        } else {
          // Standard random looking blocks based on the seed
          row.push(random() > 0.45);
        }
      }
    }
    grid.push(row);
  }

  const cellSize = size / dimension;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="bg-white p-2 rounded-lg shadow-sm border border-slate-200 shrink-0"
    >
      {grid.map((row, r) =>
        row.map((active, c) =>
          active ? (
            <rect
              key={`${r}-${c}`}
              x={c * cellSize}
              y={r * cellSize}
              width={cellSize + 0.1}
              height={cellSize + 0.1}
              fill="#0f172a"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
