import { Readable } from "stream";
import { getApiHost } from "lib/comfyui";

// 轉送 ComfyUI 的圖片 / 影片, 前端只看得到 /api/media, 不會出現家裡主機位址
// filename / subfolder 只允許安全字元並擋掉 "..", 避免被拿來讀 output 以外的檔案
const FILENAME_RE = /^[\w-]+(\.[\w-]+)*\.(png|jpe?g|webp|gif|mp4|webm|mov)$/i;
const SUBFOLDER_RE = /^[\w-]+(\/[\w-]+)*$/;

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).end();
  }

  const { filename, subfolder = "", type = "output", download } = req.query;
  if (
    typeof filename !== "string" ||
    !FILENAME_RE.test(filename) ||
    typeof subfolder !== "string" ||
    (subfolder !== "" && !SUBFOLDER_RE.test(subfolder)) ||
    type !== "output"
  ) {
    return res.status(400).json({ detail: "參數錯誤" });
  }

  try {
    const params = new URLSearchParams({ filename, subfolder, type });
    // 把 Range 轉給 ComfyUI, 影片才能拖進度條
    const headers = req.headers.range ? { Range: req.headers.range } : {};
    const response = await fetch(`${getApiHost()}/view?${params}`, { headers });
    if (!response.ok || !response.body) {
      return res.status(response.status === 416 ? 416 : 404).json({ detail: "找不到檔案" });
    }

    res.status(response.status);
    for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "last-modified", "etag"]) {
      const value = response.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    if (!response.headers.get("accept-ranges")) res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "private, max-age=86400");
    if (download) {
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    }
    if (req.method === "HEAD") return res.end();

    const stream = Readable.fromWeb(response.body);
    req.on("close", () => stream.destroy());
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  } catch (error) {
    console.log("media err---------", error);
    if (!res.headersSent) res.status(502).json({ detail: "伺服器維護中,請稍後!" });
  }
}

export const config = {
  api: {
    responseLimit: false,
  },
};
