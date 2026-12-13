import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "CargoGuard | Enterprise Fleet & Cargo Security",
  description:
    "Commercial fleet tracking, cargo security telemetry, and geospatial telemetry workspace for CargoGuard.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#f7f7f4] text-[#26251e] antialiased">{children}</body>
    </html>
  );
}
