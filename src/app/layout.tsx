import type { Metadata } from "next";
import "./globals.css";
import "./fontes.css";

export const metadata: Metadata = {
  title: "Estúdio 3D — Vídeos Verticais Animados",
  description: "Crie roteiros, storyboards e vídeos verticais 100% 3D em MP4 com IA e voz online.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="fontes-app">
      <body className="min-h-screen bg-studio-bg font-sans text-slate-100 antialiased selection:bg-blue-500/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
