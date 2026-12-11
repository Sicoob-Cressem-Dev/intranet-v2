import { Router, type RequestHandler } from "express";
import multer from "multer";
import { bancoImagensController as c } from "./banco-imagens.controller";
import { MAX_IMAGE_BYTES, requireWrites } from "./banco-imagens.rules";
import { AppError } from "../../shared/errors/app-error";

const router = Router();

let active = 0;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1,
    fields: 12,
    fieldSize: 8192,
    parts: 14,
  },
}).single("file");

function receive(handler: RequestHandler): RequestHandler {
  return async (req, res, next) => {
    requireWrites();
    if (active >= 2) throw new AppError(429, "Outros uploads em andamento.");
    active++;
    try {
      if (req.is("multipart/form-data"))
        await new Promise<void>((resolve, reject) =>
          upload(req, res, (e) => (e ? reject(e) : resolve())),
        );
      else if (!req.is("application/json"))
        throw new AppError(415, "Formato de requisição inválido.");
      await handler(req, res, next);
    } catch (e) {
      if (e instanceof multer.MulterError)
        throw new AppError(
          e.code === "LIMIT_FILE_SIZE" ? 413 : 400,
          "Upload inválido. Limite de 20 MiB.",
        );
      throw e;
    } finally {
      active--;
    }
  };
}
router.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
router.get("/categorias", c.categorias);
router.get("/configuracao", c.configuracao);
router.get("/", c.listar);
router.post("/", receive(c.criar));
router.get("/:id/preview", c.preview);
router.head("/:id/download", (_req, res) => {
  res.sendStatus(405);
});
router.get("/:id/download", c.download);
router.get("/:id", c.detalhe);
router.put("/:id", receive(c.editar));
router.patch("/:id/status", c.status);
router.patch("/:id/destaque", c.destaque);
router.delete("/:id", c.excluir);
export const bancoImagensRoutes = router;
