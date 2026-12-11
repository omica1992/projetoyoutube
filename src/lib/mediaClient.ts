/** Cliente de mídia: local usa a API; Supabase usa URL assinada direto do browser. */

export async function getMediaUrl(slug: string, file: string): Promise<string | null> {
  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(slug)}/media-url?file=${encodeURIComponent(file)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { url?: string };
    return data.url || null;
  } catch {
    return null;
  }
}

export async function uploadMedia(
  slug: string,
  file: string,
  blob: Blob,
  contentType: string
): Promise<void> {
  const res = await fetch(`/api/projects/${encodeURIComponent(slug)}/upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    mode?: "local" | "supabase" | "server";
    url?: string;
    signedUrl?: string;
    token?: string;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || "Falha ao preparar upload.");

  if (data.mode === "supabase" || data.mode === "server") {
    if (!data.signedUrl) throw new Error("Storage não retornou a URL de upload.");
    const headers: Record<string, string> = { "Content-Type": contentType };
    if (data.mode === "server" && data.token) headers["X-Media-Token"] = data.token;
    const put = await fetch(data.signedUrl, { method: "PUT", headers, body: blob });
    if (!put.ok) {
      const msg = await put.text().catch(() => "");
      throw new Error(`Falha no upload (${put.status}): ${msg.slice(0, 160)}`);
    }
  } else {
    const post = await fetch(
      data.url || `/api/projects/${encodeURIComponent(slug)}/media/${encodeURIComponent(file)}`,
      { method: "POST", body: blob }
    );
    if (!post.ok) throw new Error(`Falha no upload local: ${post.status}`);
  }

  if (file === "video.mp4") {
    await fetch(`/api/projects/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        estado: { temVideo: true, ultimaExportacao: new Date().toISOString() },
      }),
    }).catch(() => {});
  }
}
