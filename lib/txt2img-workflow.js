// 允許的人物模型, 新增人物時這裡和 pages/index.js 的選單都要加
export const ALLOWED_LORAS = [
  "flux_aya",
  "Flux_lora_IU",
  "flux-dev-lora-lyf",
  "Flux_lora_Lee-Ju-Eun",
  "lisa_rank4_bf16-step01280",
  "flux_lora_aodaivn7",
  "flux-selina-000012",
  "heart-000012",
  "sashang_v1_rank4_bf16-step02560",
  "flux-abby",
];

const ALLOWED_SIZES = ["512x768", "768x512"];
const MAX_PROMPT_LENGTH = 5000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// 從前端送來的內容只取出描述 / 人物 / 尺寸 / prompt_id, 其他一律忽略
// 不合法時回傳 { error }
export const parseTxt2imgRequest = (body) => {
  const nodes = body?.prompt;
  const text = nodes?.["50"]?.inputs?.t5xxl;
  const loraName = nodes?.["33"]?.inputs?.lora_name;
  const { width, height } = nodes?.["5"]?.inputs || {};
  const promptId = body?.prompt_id;

  if (typeof text !== "string" || !text.trim()) {
    return { error: "請輸入描述" };
  }
  if (text.length > MAX_PROMPT_LENGTH) {
    return { error: "描述太長,請縮短後再試" };
  }
  const lora = ALLOWED_LORAS.find((name) => `${name}.safetensors` === loraName);
  if (!lora) {
    return { error: "人物不存在,請重新選擇" };
  }
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    !ALLOWED_SIZES.includes(`${width}x${height}`)
  ) {
    return { error: "圖片尺寸錯誤" };
  }
  if (typeof promptId !== "string" || !UUID.test(promptId)) {
    return { error: "參數錯誤" };
  }
  return { text, lora, width, height, promptId };
};

// 固定的 ComfyUI 工作流程, 節點 48 為輸出圖片
export const buildTxt2imgWorkflow = ({ text, lora, width, height, promptId }) => ({
  client_id: "533ef3a3-001",
  prompt_id: promptId,
  prompt: {
    3: {
      class_type: "KSampler",
      inputs: {
        seed: Math.floor(Math.random() * 1e14),
        steps: 25,
        cfg: 1,
        sampler_name: "euler",
        scheduler: "ddim_uniform",
        denoise: 1,
        model: ["33", 0],
        positive: ["50", 0],
        negative: ["28", 0],
        latent_image: ["5", 0],
      },
    },
    5: {
      class_type: "EmptyLatentImage",
      inputs: { width, height, batch_size: 1 },
    },
    8: {
      class_type: "VAEDecode",
      inputs: { samples: ["3", 0], vae: ["26", 0] },
    },
    24: {
      class_type: "UNETLoader",
      inputs: {
        unet_name: "flux1-dev-fp8.safetensors",
        weight_dtype: "fp8_e4m3fn",
      },
    },
    25: {
      class_type: "DualCLIPLoader",
      inputs: {
        clip_name1: "t5xxl_fp8_e4m3fn.safetensors",
        clip_name2: "clip_l.safetensors",
        type: "flux",
      },
    },
    26: {
      class_type: "VAELoader",
      inputs: { vae_name: "ae.safetensors" },
    },
    28: {
      class_type: "CLIPTextEncode",
      inputs: { text: "", clip: ["25", 0] },
    },
    32: {
      class_type: "LoraLoader",
      inputs: {
        lora_name: "detailed_notrigger.safetensors",
        strength_model: 0.8,
        strength_clip: 1,
        model: ["24", 0],
        clip: ["25", 0],
      },
    },
    33: {
      class_type: "LoraLoader",
      inputs: {
        lora_name: `${lora}.safetensors`,
        strength_model: 0.85,
        strength_clip: 1,
        model: ["32", 0],
        clip: ["32", 1],
      },
    },
    48: {
      class_type: "SaveImage",
      inputs: { filename_prefix: `txt2img_${Date.now()}`, images: ["8", 0] },
    },
    50: {
      class_type: "CLIPTextEncodeFlux",
      inputs: {
        clip_l:
          "8K, detailed, best quality, skinny, long legs, full body shot, 1girl, suit, high heels,",
        t5xxl: text,
        guidance: 3.5,
        clip: ["33", 1],
      },
    },
  },
});
