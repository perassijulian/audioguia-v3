import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Historias a pie | Audioguía",
  description: "Audioguía para caminar: al llegar a cada punto, suena su historia.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
