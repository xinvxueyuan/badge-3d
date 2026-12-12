const ANIMATED_EXTENSIONS = new Set([".gif", ".webp", ".avif", ".apng"]);

const MIME_BY_EXTENSION = {
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".apng": "image/apng",
  ".png": "image/png",
};

function baseUrl() {
  return typeof location === "undefined" ? "http://localhost/" : location.href;
}

function pathExtension(src) {
  try {
    const pathname = new URL(src, baseUrl()).pathname.toLowerCase();
    const dot = pathname.lastIndexOf(".");
    return dot < 0 ? "" : pathname.slice(dot);
  } catch {
    return "";
  }
}

/** 动图候选：Blob/Data URL（上传、内存图片）或已知的动图扩展名。 */
export function isAnimatedCandidate(src) {
  if (!src) return false;
  try {
    const protocol = new URL(src, baseUrl()).protocol;
    if (protocol === "blob:" || protocol === "data:") return true;
  } catch {
    return false;
  }
  return ANIMATED_EXTENSIONS.has(pathExtension(src));
}

function ascii(bytes, start, end) {
  let out = "";
  for (let i = start; i < end; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function sniffMime(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 6 && ascii(bytes, 0, 4) === "GIF8") return "image/gif";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    return "image/webp";
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG") return "image/png";
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === "ftyp") {
    const brand = ascii(bytes, 8, 12);
    if (brand === "avif" || brand === "avis") return "image/avif";
  }
  return null;
}

function resolveMime(blob, buffer, src) {
  const bySniff = sniffMime(buffer);
  const byExtension = MIME_BY_EXTENSION[pathExtension(src)] ?? null;
  return [bySniff, blob.type, byExtension].filter(Boolean);
}

async function findSupportedType(Decoder, candidates) {
  for (const candidate of candidates) {
    if (await Decoder.isTypeSupported(candidate)) return candidate;
  }
  return null;
}

/**
 * 尝试把 src 当作动图打开。
 * 返回 null 表示“不是动图/浏览器不支持”，调用方应回退到静态加载。
 */
export async function openAnimatedImage(src, crossOrigin) {
  const Decoder = globalThis.ImageDecoder;
  if (typeof Decoder !== "function" || typeof Decoder.isTypeSupported !== "function") {
    return null;
  }

  const credentials = crossOrigin === "use-credentials" ? "include" : "same-origin";
  const response = await fetch(src, { mode: "cors", credentials });
  if (!response.ok) return null;

  const blob = await response.blob();
  const buffer = await blob.arrayBuffer();
  const type = await findSupportedType(Decoder, resolveMime(blob, buffer, src));
  if (!type) return null;

  let decoder;
  try {
    decoder = new Decoder({ data: buffer, type });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    if (!track?.animated || track.frameCount < 2) {
      decoder.close();
      return null;
    }

    const frameCount = track.frameCount;
    return {
      frameCount,
      async frame(index) {
        const { image } = await decoder.decode({ frameIndex: index % frameCount });
        return image;
      },
      close() {
        try {
          decoder.close();
        } catch {
          // Already closed or the decoder never finished opening.
        }
      },
    };
  } catch (error) {
    try {
      decoder?.close();
    } catch {
      // Ignore a second close while unwinding.
    }
    if (error?.name === "NotSupportedError" || error?.name === "InvalidStateError") return null;
    throw error;
  }
}
