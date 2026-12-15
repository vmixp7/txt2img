// 舊網址相容: 已改用 /api/media
import handler from "pages/api/media";

export default handler;

export const config = {
  api: {
    responseLimit: false,
  },
};
