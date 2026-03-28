import { vi } from "vitest";
import React from "react";

export const ResponsiveContainer = ({ children }: { children: React.ReactNode }) =>
  React.createElement("div", { "data-testid": "responsive-container" }, children);
export const AreaChart = vi.fn(({ children }: any) =>
  React.createElement("div", { "data-testid": "area-chart" }, children));
export const Area = vi.fn(() => null);
export const BarChart = vi.fn(({ children }: any) =>
  React.createElement("div", { "data-testid": "bar-chart" }, children));
export const Bar = vi.fn(() => null);
export const Cell = vi.fn(() => null);
export const XAxis = vi.fn(() => null);
export const YAxis = vi.fn(() => null);
export const CartesianGrid = vi.fn(() => null);
export const Tooltip = vi.fn(() => null);
export const Legend = vi.fn(() => null);
