import { AppError } from "../../shared/errors/app-error";

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export function writesEnabled() {
  return (
    process.env.BANCO_IMAGENS_WRITE_ENABLED === "true" &&
    process.env.NODE_ENV !== "test"
  );
}
export function requireWrites() {
  if (!writesEnabled())
    throw new AppError(403, "Gravações do Banco de Imagens desabilitadas.");
}
export function inspectImage(file: Express.Multer.File) {
  const b = file.buffer;
  if (!b.length || b.length > MAX_IMAGE_BYTES)
    throw new AppError(400, "Tamanho inválido.");
  let mime = "",
    extension = "",
    width = 0,
    height = 0;
  if (
    b.length >= 24 &&
    b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    b.toString("ascii", 12, 16) === "IHDR"
  ) {
    mime = "image/png";
    extension = "png";
    width = b.readUInt32BE(16);
    height = b.readUInt32BE(20);
  } else if (
    b.length >= 13 &&
    ["GIF87a", "GIF89a"].includes(b.toString("ascii", 0, 6))
  ) {
    mime = "image/gif";
    extension = "gif";
    width = b.readUInt16LE(6);
    height = b.readUInt16LE(8);
  } else if (
    b.length >= 30 &&
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.toString("ascii", 8, 12) === "WEBP"
  ) {
    mime = "image/webp";
    extension = "webp";
    const kind = b.toString("ascii", 12, 16);
    if (kind === "VP8X") {
      width = 1 + b.readUIntLE(24, 3);
      height = 1 + b.readUIntLE(27, 3);
    } else if (
      kind === "VP8 " &&
      b[23] === 157 &&
      b[24] === 1 &&
      b[25] === 42
    ) {
      width = b.readUInt16LE(26) & 16383;
      height = b.readUInt16LE(28) & 16383;
    } else if (kind === "VP8L" && b[20] === 47) {
      const n = b.readUInt32LE(21);
      width = (n & 16383) + 1;
      height = ((n >>> 14) & 16383) + 1;
    }
  } else if (b.length >= 4 && b[0] === 255 && b[1] === 216) {
    mime = "image/jpeg";
    extension = "jpg";
    for (let p = 2; p + 4 < b.length; ) {
      if (b[p++] !== 255) break;
      while (p < b.length && b[p] === 255) p++;
      const marker = b[p++];
      if (marker === 218 || marker === 217 || p + 2 > b.length) break;
      const len = b.readUInt16BE(p);
      if (len < 2 || p + len > b.length) break;
      if (
        [
          192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207,
        ].includes(marker) &&
        len >= 7
      ) {
        height = b.readUInt16BE(p + 3);
        width = b.readUInt16BE(p + 5);
        break;
      }
      p += len;
    }
  }
  if (
    !mime ||
    file.mimetype !== mime ||
    !width ||
    !height ||
    width * height > 100000000
  )
    throw new AppError(415, "Imagem inválida ou formato não permitido.");
  const name =
    file.originalname
      .split(/[\\\\/]/)
      .pop()
      ?.replace(/[\x00-\x1f\x7f]/g, "")
      .trim() || `imagem.${extension}`;
  if (Buffer.byteLength(name, "utf8") > 500)
    throw new AppError(400, "Nome de arquivo muito longo.");
  return {
    name,
    mime,
    extension,
    width,
    height,
    orientation:
      width === height
        ? "QUADRADA"
        : width > height
          ? "HORIZONTAL"
          : "VERTICAL",
    bytes: b.length,
    blob: b,
  };
}
export type ImageFile = ReturnType<typeof inspectImage>;
