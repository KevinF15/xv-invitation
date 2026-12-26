export interface SparkleSpec {
  x: string;
  y: string;
  size: string;
  dx: string;
  dy: string;
  delay: string;
}

export const GOLD_SPARKLES: SparkleSpec[] = [
  // Left curve and lantern edge
  { x: "6%", y: "48%", size: "6px", dx: "-13px", dy: "-3px", delay: "0.02s" },
  { x: "7%", y: "34%", size: "5px", dx: "-11px", dy: "-9px", delay: "0.06s" },
  { x: "7%", y: "64%", size: "6px", dx: "-12px", dy: "8px", delay: "0.08s" },
  { x: "9%", y: "24%", size: "4px", dx: "-9px", dy: "-11px", delay: "0.11s" },
  { x: "9%", y: "76%", size: "5px", dx: "-10px", dy: "10px", delay: "0.14s" },
  { x: "11%", y: "42%", size: "4px", dx: "-8px", dy: "-6px", delay: "0.12s" },
  { x: "11%", y: "58%", size: "5px", dx: "-8px", dy: "7px", delay: "0.16s" },
  // Top-left rail spread to center
  { x: "14%", y: "18%", size: "6px", dx: "-7px", dy: "-12px", delay: "0.18s" },
  { x: "20%", y: "16%", size: "4px", dx: "-4px", dy: "-11px", delay: "0.22s" },
  { x: "25%", y: "19%", size: "7px", dx: "-2px", dy: "-13px", delay: "0.27s" },
  { x: "31%", y: "15%", size: "4px", dx: "2px", dy: "-10px", delay: "0.33s" },
  { x: "37%", y: "18%", size: "6px", dx: "3px", dy: "-12px", delay: "0.39s" },
  { x: "43%", y: "16%", size: "5px", dx: "4px", dy: "-11px", delay: "0.45s" },
  { x: "47%", y: "20%", size: "4px", dx: "5px", dy: "-9px", delay: "0.50s" },
  // Bottom-left rail spread to center
  { x: "15%", y: "82%", size: "5px", dx: "-6px", dy: "12px", delay: "0.19s" },
  { x: "21%", y: "84%", size: "7px", dx: "-3px", dy: "13px", delay: "0.25s" },
  { x: "27%", y: "80%", size: "4px", dx: "-1px", dy: "10px", delay: "0.30s" },
  { x: "33%", y: "84%", size: "6px", dx: "2px", dy: "12px", delay: "0.36s" },
  { x: "39%", y: "81%", size: "4px", dx: "4px", dy: "11px", delay: "0.42s" },
  { x: "45%", y: "83%", size: "6px", dx: "5px", dy: "11px", delay: "0.48s" },
];

export const SILVER_SPARKLES: SparkleSpec[] = [
  // Top-right rail from center to gears
  { x: "53%", y: "18%", size: "5px", dx: "-3px", dy: "-10px", delay: "0.48s" },
  { x: "58%", y: "16%", size: "6px", dx: "2px", dy: "-12px", delay: "0.54s" },
  { x: "64%", y: "19%", size: "4px", dx: "3px", dy: "-10px", delay: "0.60s" },
  { x: "70%", y: "16%", size: "7px", dx: "5px", dy: "-13px", delay: "0.66s" },
  { x: "76%", y: "18%", size: "4px", dx: "6px", dy: "-11px", delay: "0.72s" },
  { x: "82%", y: "15%", size: "6px", dx: "8px", dy: "-12px", delay: "0.78s" },
  // Bottom-right rail from center to gears
  { x: "55%", y: "82%", size: "4px", dx: "-2px", dy: "11px", delay: "0.52s" },
  { x: "61%", y: "84%", size: "6px", dx: "2px", dy: "12px", delay: "0.58s" },
  { x: "67%", y: "80%", size: "5px", dx: "4px", dy: "10px", delay: "0.64s" },
  { x: "73%", y: "84%", size: "7px", dx: "6px", dy: "13px", delay: "0.70s" },
  { x: "79%", y: "81%", size: "4px", dx: "7px", dy: "11px", delay: "0.76s" },
  { x: "84%", y: "84%", size: "6px", dx: "9px", dy: "12px", delay: "0.82s" },
  // Right gears and scroll edge
  { x: "88%", y: "23%", size: "5px", dx: "10px", dy: "-11px", delay: "0.84s" },
  { x: "89%", y: "77%", size: "5px", dx: "10px", dy: "10px", delay: "0.86s" },
  { x: "91%", y: "35%", size: "6px", dx: "12px", dy: "-8px", delay: "0.88s" },
  { x: "91%", y: "66%", size: "6px", dx: "12px", dy: "8px", delay: "0.90s" },
  { x: "93%", y: "47%", size: "7px", dx: "14px", dy: "-2px", delay: "0.92s" },
  { x: "93%", y: "56%", size: "5px", dx: "13px", dy: "4px", delay: "0.94s" },
  { x: "86%", y: "30%", size: "4px", dx: "9px", dy: "-7px", delay: "0.80s" },
  { x: "86%", y: "70%", size: "4px", dx: "9px", dy: "7px", delay: "0.82s" },
];
