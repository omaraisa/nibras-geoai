import type { Metadata } from "next";
import "@arcgis/core/assets/esri/themes/light/main.css";
import "./globals.css";
import { APP_TITLE } from "@/lib/config";

export const metadata: Metadata = {
  title: APP_TITLE,
  description: "AI-assisted GIS demo for exploring Saudi districts, regions, and indicators on ArcGIS.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
