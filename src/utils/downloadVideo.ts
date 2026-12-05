export async function downloadMp4WithProgress(
  primaryUrl: string,
  filename: string,
  onProgress?: (percent: number) => void
): Promise<void> {
  const urlsToTry = [primaryUrl, `/assets/video/${filename}?dl=${Date.now()}`];

  let validResponse: Response | null = null;
  for (const url of urlsToTry) {
    try {
      const res = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && !ct.includes('text/html')) {
        validResponse = res;
        break;
      }
    } catch {
      // try next fallback URL
    }
  }

  if (!validResponse) {
    throw new Error('Could not fetch authenticated MP4 stream');
  }

  const totalBytes = Number(validResponse.headers.get('content-length') || '0');
  const reader = validResponse.body?.getReader();

  let blob: Blob;
  if (reader) {
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    let verifiedMagic = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.length > 0) {
        if (!verifiedMagic) {
          verifiedMagic = true;
          const headText = new TextDecoder().decode(value.slice(0, 32)).trim().toLowerCase();
          if (headText.startsWith('<!doctype') || headText.startsWith('<html')) {
            throw new Error('Received HTML login/cookie page instead of MP4');
          }
        }
        chunks.push(value);
        loaded += value.length;
        if (onProgress && totalBytes > 0) {
          onProgress(Math.min(99, Math.round((loaded / totalBytes) * 100)));
        }
      }
    }
    blob = new Blob(chunks as BlobPart[], { type: 'video/mp4' });
  } else {
    const buf = await validResponse.arrayBuffer();
    const headText = new TextDecoder().decode(buf.slice(0, 32)).trim().toLowerCase();
    if (headText.startsWith('<!doctype') || headText.startsWith('<html')) {
      throw new Error('Received HTML login/cookie page instead of MP4');
    }
    blob = new Blob([buf], { type: 'video/mp4' });
  }

  if (onProgress) onProgress(100);

  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 15000);
}
