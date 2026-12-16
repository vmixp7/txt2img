import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import "bootstrap/dist/css/bootstrap.css";
import {
  Upload as UploadIcon,
  X as RemoveIcon,
  LayoutGrid as TemplateIcon,
  XCircle as StartOverIcon,
  Film as FilmIcon,
  History as HistoryIcon,
} from "lucide-react";
import {
  Button,
  Modal,
  ModalBody,
  ModalFooter,
  Container,
  Row,
  Col,
} from "reactstrap";
import Navbar from "components/navbar";
import HistoryModal from "components/history-modal";
import { loadHistory, saveHistory, addHistory } from "lib/history";
import Seo from "components/seo";
import { appName } from "../index";

export const pageName = "圖生影片";
export const pageSubtitle = "上傳一張圖片,選擇模板或輸入描述,讓圖片動起來";
const pageDescription =
  "免費的 AI 圖生影片工具,上傳一張 JPG、PNG 或 WebP 圖片,選擇模板或用中文描述動作,就能把照片變成影片。";

// 模板清單由後台 (/admin) 管理, 從 /api/v1/templates 載入
// 每筆 { id, label, image, prompt }, image 為模板縮圖網址

// 每列 3 個, 與文生圖的人物選單相同版型
const chunk = (arr, size) =>
  Array.from({ length: Math.ceil(arr.length / size) }, (_, i) =>
    arr.slice(i * size, i * size + size),
  );

// 歷史紀錄每筆 { id, key, prompt, templateId, createdAt, favorite }
const HISTORY_STORAGE_KEY = "img2video_history";

const historyImageUrl = (key) =>
  `/api/v1/img2video/image?${new URLSearchParams({ key })}`;

export default function Img2Video() {
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageKey, setImageKey] = useState(null);
  // 從歷史紀錄套用的 S3 key, 不必重新上傳
  const [historyKey, setHistoryKey] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  // 從文生圖結果帶過來的檔名 (?image=txt2img_xxx.png)
  const [sourceFilename, setSourceFilename] = useState(null);
  const [prompt, setPrompt] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [videoTemplates, setVideoTemplates] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const promptInputRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    if (!router.isReady) return;
    const { image } = router.query;
    if (
      typeof image === "string" &&
      /^txt2img_[\w-]+\.(png|jpe?g|webp)$/.test(image)
    ) {
      setSourceFilename(image);
    }
  }, [router.isReady, router.query]);

  useEffect(() => {
    fetch("/api/v1/templates")
      .then((res) => res.json())
      .then((data) => setVideoTemplates(data.items || []))
      .catch((error) => console.log("templates err---------", error));
  }, []);

  useEffect(() => {
    if (!router.isReady) return;
    const list = loadHistory(HISTORY_STORAGE_KEY);
    setHistory(list);
    // 從結果頁「再做一部」回來 (?again=1), 帶入上一筆紀錄的圖片與描述
    if (router.query.again && list[0]) {
      setHistoryKey(list[0].key);
      setPrompt(list[0].prompt);
      setSelectedTemplate(list[0].templateId);
    }
  }, [router.isReady]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // 換圖後需重新上傳
    setImageKey(null);
    if (imageFile) {
      const url = URL.createObjectURL(imageFile);
      setImagePreview(url);
      return () => URL.revokeObjectURL(url);
    }
    if (sourceFilename) {
      const params = new URLSearchParams({
        filename: sourceFilename,
        type: "output",
      });
      setImagePreview(`/api/media?${params}`);
      return;
    }
    if (historyKey) {
      setImagePreview(historyImageUrl(historyKey));
      return;
    }
    setImagePreview(null);
  }, [imageFile, sourceFilename, historyKey]);

  const removeImage = () => {
    setImageFile(null);
    setSourceFilename(null);
    setHistoryKey(null);
  };

  const recordHistory = (key) => {
    // 同一張圖 + 同一段 prompt 只留最新一筆
    const list = addHistory(
      HISTORY_STORAGE_KEY,
      { key, prompt, templateId: selectedTemplate },
      (h) => h.key === key && h.prompt === prompt,
    );
    setHistory(list);
  };

  const applyHistory = (entry) => {
    setImageFile(null);
    setSourceFilename(null);
    setHistoryKey(entry.key);
    setPrompt(entry.prompt);
    setSelectedTemplate(entry.templateId);
    setError(null);
    setHistoryOpen(false);
  };

  const deleteHistory = (id) => {
    const list = history.filter((h) => h.id !== id);
    saveHistory(HISTORY_STORAGE_KEY, list);
    setHistory(list);
  };

  const toggleFavorite = (id) => {
    const list = history.map((h) =>
      h.id === id ? { ...h, favorite: !h.favorite } : h,
    );
    saveHistory(HISTORY_STORAGE_KEY, list);
    setHistory(list);
  };

  // 清除全部時保留最愛
  const clearHistory = () => {
    const list = history.filter((h) => h.favorite);
    saveHistory(HISTORY_STORAGE_KEY, list);
    setHistory(list);
  };

  const onDrop = useCallback((acceptedFiles) => {
    if (acceptedFiles.length === 0) {
      setError("請上傳圖片檔案 (jpg / png / webp)");
      return;
    }
    setError(null);
    setSourceFilename(null);
    setHistoryKey(null);
    setImageFile(acceptedFiles[0]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] },
    multiple: false,
  });

  const handleTemplate = (template) => {
    if (template === "custom") {
      setSelectedTemplate(null);
      setPrompt("");
      setTemplateOpen(false);
      setTimeout(() => promptInputRef.current?.focus(), 350);
      return;
    }
    setSelectedTemplate(template.id);
    setPrompt(template.prompt);
  };

  const startOver = () => {
    removeImage();
    setPrompt("");
    setSelectedTemplate(null);
    setError(null);
    setIsProcessing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!imageFile && !sourceFilename && !historyKey) {
      setError("請先上傳一張圖片");
      return;
    }
    setError(null);
    setIsProcessing(true);

    try {
      let source;
      if (imageFile) {
        const key = imageKey || (await uploadImage(imageFile));
        setImageKey(key);
        source = { key };
      } else if (sourceFilename) {
        source = { sourceFilename };
      } else {
        source = { key: historyKey };
      }

      const res = await fetch("/api/v1/img2video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...source, prompt }),
      });
      const data = await res.json();
      if (res.status > 201) {
        throw new Error(data.detail || "影片生成失敗,請稍後再試");
      }
      if (data.key) recordHistory(data.key);
      router.push(`/img2video/result?id=${data.promptId}`);
    } catch (error) {
      console.log("img2video err---------", error);
      setError(error.message);
      setIsProcessing(false);
    }
  };

  // 取得 presigned URL 後直接上傳到 S3, 回傳 S3 key
  const uploadImage = async (file) => {
    const res = await fetch("/api/v1/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: file.type }),
    });
    const data = await res.json();
    if (res.status > 201) {
      throw new Error(data.detail || "無法取得上傳網址");
    }

    const putRes = await fetch(data.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!putRes.ok) {
      throw new Error("圖片上傳失敗,請稍後再試");
    }
    return data.key;
  };

  const currentTemplate = videoTemplates.find((t) => t.id === selectedTemplate);

  return (
    <div>
      <Seo
        title={`${pageName} - 免費 AI 圖片轉影片 | ${appName}`}
        description={pageDescription}
        path="/img2video"
      />

      <Navbar />

      <main className="max-w-[700px] mx-auto mt-8 px-4">
        <hgroup className="pt-8">
          <h1 className="text-center text-2xl font-bold mx-6">
            AI 圖生影片:把照片變成影片
          </h1>
          <p className="text-center text-lg opacity-60 m-6">{pageSubtitle}</p>
        </hgroup>

        <form
          onSubmit={handleSubmit}
          className="container animate-in fade-in duration-700"
        >
          {/* 上傳圖片 */}
          {imagePreview ? (
            <div className="relative bg-gray-100 rounded-lg p-3">
              <img
                src={imagePreview}
                alt="上傳的圖片"
                className="mx-auto max-h-[480px] rounded-md object-contain"
              />
              <button
                type="button"
                onClick={removeImage}
                disabled={isProcessing}
                className="absolute top-5 right-5 p-1 rounded-full bg-black bg-opacity-50 text-white hover:bg-opacity-70"
                aria-label="移除圖片"
              >
                <RemoveIcon className="h-5 w-5" />
              </button>
              <div
                {...getRootProps()}
                className="mt-3 text-center text-sm text-blue-800 cursor-pointer hover:underline"
              >
                <input {...getInputProps()} />
                更換圖片
              </div>
            </div>
          ) : (
            <div
              {...getRootProps()}
              className={`flex flex-col items-center justify-center h-64 rounded-lg border-2 border-dashed cursor-pointer select-none transition-colors ${
                isDragActive
                  ? "border-blue-800 bg-blue-50"
                  : "border-gray-300 bg-gray-50 hover:border-blue-800"
              }`}
            >
              <input {...getInputProps()} />
              <UploadIcon className="h-10 w-10 text-gray-400 mb-3" />
              <p className="text-gray-600 font-medium">
                {isDragActive ? "放開以上傳圖片" : "點擊或拖曳圖片到這裡上傳"}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                支援 JPG / PNG / WEBP
              </p>
            </div>
          )}

          {/* 已選模板 */}
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-gray-600">
              模板:{" "}
              <span className="font-semibold text-gray-900">
                {currentTemplate ? currentTemplate.label : "自訂"}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setTemplateOpen(true)}
              className="text-sm text-blue-800 font-semibold hover:underline"
            >
              選擇模板
            </button>
          </div>

          {/* Prompt */}
          <div className="flex mt-2">
            <textarea
              ref={promptInputRef}
              rows="4"
              name="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="描述影片中的動作或畫面,未輸入時預設:她轉頭微笑,頭髮隨風飄逸"
              className="block w-full flex-grow rounded-md"
              disabled={isProcessing}
            />
          </div>

          <div className="flex mt-3">
            <button
              className="bg-blue-800 hover:bg-blue-900 disabled:opacity-50 w-full text-white rounded-md text-2xl inline-flex items-center justify-center p-3"
              type="submit"
              disabled={isProcessing}
            >
              <FilmIcon className="h-6 w-6 mr-2" />
              {isProcessing ? "送出中..." : "生成影片"}
            </button>
          </div>

          {error && (
            <div className="mt-3 text-left">
              <p className="bold text-red-500">{error}</p>
            </div>
          )}

          <div style={{ height: "100px", width: "100%" }} />
        </form>

        {/* 使用說明 */}
        <section className="pb-24 text-gray-700 leading-relaxed">
          <h2 className="text-xl font-bold mb-3">如何把圖片轉成影片</h2>
          <ol className="list-decimal pl-5 mb-6">
            <li>上傳一張 JPG、PNG 或 WebP 圖片。</li>
            <li>從「模板」選擇動作,或自己描述畫面要怎麼動。</li>
            <li>按下「生成影片」,完成後就能在結果頁觀看影片。</li>
          </ol>
          <h2 className="text-xl font-bold mb-3">上傳前請注意</h2>
          <p>
            請使用你擁有權利的圖片。如果照片中有真人,請先取得對方同意。還沒有圖片的話,可以先用
            <Link href="/">
              <a>文生圖</a>
            </Link>
            產生一張。
          </p>
        </section>

        {/* 模板選單 */}
        <Modal
          toggle={() => setTemplateOpen(!templateOpen)}
          isOpen={templateOpen}
        >
          <div className="modal-header">
            <h5 className="modal-title">選擇模板</h5>
            <button
              aria-label="Close"
              className="close"
              type="button"
              onClick={() => setTemplateOpen(false)}
              style={{ fontSize: "2.5rem", lineHeight: "1" }}
            >
              <span aria-hidden={true}>×</span>
            </button>
          </div>
          <ModalBody>
            <button
              className="text-center mb-4 w-full rounded-md text-lg p-2 bg-blue-800 text-white font-bold hover:bg-blue-900 border-0 shadow-lg"
              onClick={() => handleTemplate("custom")}
            >
              ✨ 自訂 Prompt
            </button>
            <Container>
              {chunk(videoTemplates, 3).map((row, i) => (
                <Row key={i}>
                  {row.map((t) => (
                    <Col key={t.id}>
                      <div
                        className={
                          "lora_img " +
                          (selectedTemplate === t.id ? "opacity-100" : "")
                        }
                        aria-selected={selectedTemplate === t.id}
                        onClick={() => handleTemplate(t)}
                      >
                        {t.image ? (
                          <img
                            src={t.image}
                            alt={t.label}
                            className="w-full h-[150px] object-cover rounded-md"
                          />
                        ) : (
                          <div className="w-full h-[150px] rounded-md bg-gray-300 flex items-center justify-center">
                            <FilmIcon className="h-8 w-8 text-gray-500" />
                          </div>
                        )}
                      </div>
                      <p className="text-center text-sm mt-1">{t.label}</p>
                    </Col>
                  ))}
                  {Array.from({ length: 3 - row.length }, (_, k) => (
                    <Col key={`empty-${k}`} />
                  ))}
                </Row>
              ))}
            </Container>
          </ModalBody>
          <ModalFooter>
            <Button
              color="primary"
              type="button"
              onClick={() => setTemplateOpen(false)}
            >
              關閉
            </Button>
          </ModalFooter>
        </Modal>

        {/* 歷史紀錄 */}
        <HistoryModal
          isOpen={historyOpen}
          toggle={() => setHistoryOpen(!historyOpen)}
          items={history}
          imageUrl={(h) => historyImageUrl(h.key)}
          onApply={applyHistory}
          onDelete={deleteHistory}
          onClear={clearHistory}
          onToggleFavorite={toggleFavorite}
          emptyText="還沒有紀錄,生成影片後會自動保存圖片與描述"
        />
      </main>

      <footer
        className="w-full"
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          width: "100%",
          height: "60px",
          backgroundColor: "#374151",
          color: "#ffffff",
          textAlign: "center",
          lineHeight: "60px",
          zIndex: 1000,
          margin: 0,
        }}
      >
        <div className="text-center bg-gray-700 text-white">
          <button
            className="lil-button text-white bg-transparent hover:bg-transparent"
            onClick={() => setTemplateOpen(true)}
          >
            <TemplateIcon className="icon" />
            模板
          </button>
          <button
            className="lil-button text-white bg-transparent hover:bg-transparent"
            onClick={() => setHistoryOpen(true)}
          >
            <HistoryIcon className="icon" />
            紀錄
          </button>
          {(imagePreview || prompt) && (
            <button
              className="lil-button text-white bg-transparent hover:bg-transparent"
              onClick={startOver}
            >
              <StartOverIcon className="icon" />
              清除
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
