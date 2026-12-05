"use client";

import { apiClient } from "@/lib/api-client";

import { useState, useRef } from "react";
import { Upload, X, Loader2, Image as ImageIcon, Video, Link as LinkIcon } from "lucide-react";


interface MediaUploadProps {
  value: string;
  onChange: (url: string) => void;
  type?: "image" | "video" | "both";
  placeholder?: string;
  className?: string;
  onUploadingChange?: (uploading: boolean) => void;
  allowWebm?: boolean;
  maxSizeMB?: number;
}

export function MediaUpload({
  value,
  onChange,
  type = "both",
  placeholder = "Tải file lên hoặc dán link",
  className = "",
  onUploadingChange,
  allowWebm = false,
  maxSizeMB,
}: MediaUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg("");

    // Validate size
    const isImage =
      file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);
    const isWebm = /\.webm$/i.test(file.name) || file.type === "video/webm";
    const isVideo = file.type.startsWith("video/") || isWebm;

    if (type === "image" && !isImage && !(allowWebm && isWebm)) {
      setErrorMsg(allowWebm ? "Vui lòng chọn file ảnh hoặc WebM." : "Vui lòng chọn file ảnh.");
      return;
    }
    if (type === "video" && !isVideo) {
      setErrorMsg("Vui lòng chọn file video.");
      return;
    }

    const sizeLimitMB = maxSizeMB ?? (isVideo ? 50 : 10);
    if (file.size > sizeLimitMB * 1024 * 1024) {
      setErrorMsg(`Kích thước tệp không được vượt quá ${sizeLimitMB}MB`);
      return;
    }

    setIsUploading(true);
    onUploadingChange?.(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await apiClient.request("/media/upload?isPublic=true", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        onChange(data.url);
      } else {
        const message = res.data?.message;
        setErrorMsg(Array.isArray(message) ? message.join("\n") : message || "Tải lên thất bại");
      }
    } catch (error) {
      console.error(error);
      setErrorMsg("Lỗi kết nối khi tải lên");
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const isValueVideo =
    value?.match(/\.(mp4|webm|ogg)(?:[?#]|$)/i) ||
    value?.includes("youtube.com") ||
    value?.includes("vimeo.com");

  return (
    <div className={`space-y-2 ${className}`}>
      {value ? (
        <div className="group relative flex min-h-[150px] flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
          {isValueVideo ? (
            <video src={value} controls className="max-h-64 w-full bg-black object-contain" />
          ) : (
            <img
              loading="lazy"
              src={value}
              alt="Media"
              className="max-h-64 w-full object-contain"
            />
          )}

          {/* Overlay to remove or change */}
          <div className="absolute inset-0 flex items-center justify-center gap-4 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Thay đổi
            </button>
            <button
              type="button"
              onClick={() => onChange("")}
              className="rounded-lg bg-rose-600 p-2 text-white shadow-sm transition hover:bg-rose-700"
            >
              <X size={20} />
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="group relative flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:bg-slate-800"
        >
          {isUploading ? (
            <div className="flex flex-col items-center text-blue-600">
              <Loader2 className="mb-2 h-8 w-8 animate-spin" />
              <span className="text-sm font-medium">Đang tải lên...</span>
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center gap-3 text-slate-400 transition group-hover:text-blue-500">
                {type === "both" && <Upload size={32} />}
                {type === "image" && <ImageIcon size={32} />}
                {type === "video" && <Video size={32} />}
              </div>
              <p className="text-center text-sm font-medium text-slate-600 dark:text-slate-400">
                Kéo thả hoặc nhấp để tải{" "}
                {type === "image" ? "ảnh" : type === "video" ? "video" : "file"} lên
              </p>
              <p className="mt-2 text-center text-xs text-slate-400 dark:text-slate-500">
                {type === "image"
                  ? `Hỗ trợ PNG, JPG, GIF, SVG, WebP${allowWebm ? ", WebM" : ""} (Tối đa ${maxSizeMB ?? 10}MB)`
                  : type === "video"
                    ? `Hỗ trợ MP4, WEBM (Tối đa ${maxSizeMB ?? 50}MB)`
                    : `Ảnh (Tối đa ${maxSizeMB ?? 10}MB) - Video (Tối đa ${maxSizeMB ?? 50}MB)`}
              </p>
            </>
          )}
        </div>
      )}

      {errorMsg && <p className="mt-1 text-center text-sm font-medium text-rose-500">{errorMsg}</p>}

      <div className="mt-2 flex items-center gap-2">
        <LinkIcon size={16} className="text-slate-400" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 border-b border-slate-200 bg-transparent py-1 text-sm text-slate-700 transition-colors focus:border-[color:var(--focus-border)] focus:outline-none dark:border-slate-700 dark:text-slate-300"
        />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={
          type === "image"
            ? `image/*,.webp${allowWebm ? ",.webm,video/webm" : ""}`
            : type === "video"
              ? "video/*"
              : "image/*,video/*"
        }
        className="hidden"
        onChange={handleFileSelect}
        disabled={isUploading}
      />
    </div>
  );
}
