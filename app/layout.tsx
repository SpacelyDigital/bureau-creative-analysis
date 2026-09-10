import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bureau Obscura | Creative Analysis Division",
  description: "Compare image and video generation models against brand standards, review their outputs, and measure production cost.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
