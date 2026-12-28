"use client";

import { useEffect, useState } from "react";
import { Copy, Film, Image as ImageIcon, Plus, Trash2, Upload } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { isDirectVideoUrl, resolveMediaUrl } from "@/lib/cms";
import {
  CMS_INPUT_CLASS,
  CmsDialog,
  CmsEmptyState,
  CmsField,
} from "@/components/cms/CmsPrimitives";

const INITIAL_URL_FORM = {
  title: "",
  altText: "",
  description: "",
  mediaType: "image",
  url: "",
  category: "general",
  isActive: true,
};

export default function CmsMediaLibrary({ canEdit, onUpdated }) {
  const toast = useToast();
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [urlModalOpen, setUrlModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [urlForm, setUrlForm] = useState(INITIAL_URL_FORM);
  const [uploadMeta, setUploadMeta] = useState({
    title: "",
    altText: "",
    mediaType: "image",
    category: "general",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  async function loadMedia() {
    setReloadTick((t) => t + 1);
  }

  useEffect(() => {
    let active = true;
    apiFetch("/admin/cms/media")
      .then((res) => {
        if (active) setMedia(Array.isArray(res.media) ? res.media : []);
      })
      .catch((err) => {
        if (active) toast.error(err.message || "Failed to load media library");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick, toast]);

  async function handleAddUrl(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/admin/cms/media", {
        method: "POST",
        body: JSON.stringify(urlForm),
      });
      toast.success("Media URL saved to library.");
      setUrlForm(INITIAL_URL_FORM);
      setUrlModalOpen(false);
      await loadMedia();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to save media item");
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadFile(e) {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Please select an image or video file to upload.");
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      toast.error("Maximum allowed file size is 5 MB.");
      return;
    }
    setSaving(true);
    try {
      const base64Data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read file"));
        reader.readAsDataURL(selectedFile);
      });

      await apiFetch("/admin/cms/media/upload", {
        method: "POST",
        body: JSON.stringify({
          title: uploadMeta.title || selectedFile.name,
          altText: uploadMeta.altText,
          mediaType: selectedFile.type.startsWith("video/") ? "video" : uploadMeta.mediaType,
          category: uploadMeta.category,
          mimeType: selectedFile.type,
          base64Data,
        }),
      });
      toast.success("File uploaded securely to Media Library.");
      setSelectedFile(null);
      setUploadMeta({ title: "", altText: "", mediaType: "image", category: "general" });
      setUploadModalOpen(false);
      await loadMedia();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Upload failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      await apiFetch(`/admin/cms/media/${id}`, { method: "DELETE" });
      setConfirmDeleteId(null);
      toast.success("Media asset deleted.");
      await loadMedia();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to delete media");
    }
  }

  async function copyUrl(url) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("URL copied to clipboard — paste it into any CMS page or post.");
    } catch {
      toast.info(url, { title: "Media URL" });
    }
  }

  return (
    <div className="space-y-5">
      <div className="m3-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold text-[#141416]">Media Library</h2>
          <p className="text-xs text-[#6d6f78]">
            Upload PNG/JPEG/WebP/GIF/MP4/WebM files (up to 5 MB, SVG blocked for security) or register verified HTTPS URLs.
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="btn-m3-primary px-4 py-2 text-xs font-semibold"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Upload File
            </button>
            <button
              type="button"
              onClick={() => setUrlModalOpen(true)}
              className="btn-m3-outlined px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Media URL
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-[#6d6f78]">Loading media assets...</p>
      ) : media.length === 0 ? (
        <CmsEmptyState
          message="No media assets yet. Upload images, banners, videos, or add external URLs."
          actionLabel={canEdit ? "Upload First Asset" : undefined}
          onAction={canEdit ? () => setUploadModalOpen(true) : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((item) => {
            const previewUrl = resolveMediaUrl(item.url);
            const isVideo = item.mediaType === "video" || isDirectVideoUrl(item.url);
            return (
              <article key={item._id} className="m3-card overflow-hidden">
                <div className="flex h-40 items-center justify-center bg-[#f5f1ff] p-3">
                  {isVideo ? (
                    previewUrl && isDirectVideoUrl(previewUrl) ? (
                      <video src={previewUrl} controls className="max-h-full w-full rounded-lg" />
                    ) : (
                      <Film className="h-10 w-10 text-[#5e3bee]" aria-hidden="true" />
                    )
                  ) : previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrl}
                      alt={item.altText || item.title}
                      className="max-h-full max-w-full rounded-lg object-contain"
                    />
                  ) : (
                    <ImageIcon className="h-10 w-10 text-[#5e3bee]" aria-hidden="true" />
                  )}
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#f2ecff] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#4b29d6]">
                      {item.mediaType}
                    </span>
                    <span className="text-[10px] text-[#6d6f78]">{item.category}</span>
                  </div>
                  <h3 className="mt-2 truncate text-sm font-semibold text-[#141416]">{item.title}</h3>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-[#757882]">{item.url}</p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#efedf7] pt-3">
                    <button
                      type="button"
                      onClick={() => copyUrl(item.url)}
                      className="btn-m3-tonal px-3 py-1 text-[11px] font-semibold"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy URL
                    </button>
                    {canEdit && (
                      confirmDeleteId === item._id ? (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(item._id)}
                            className="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="btn-m3-outlined px-2.5 py-1 text-[11px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item._id)}
                          aria-label={`Delete ${item.title}`}
                          className="rounded-full p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload File Modal */}
      <CmsDialog
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Upload Media File"
        subtitle="Accepted: PNG, JPEG, WebP, GIF, MP4, WebM · Max 5 MB"
        width="540px"
      >
        <form onSubmit={handleUploadFile} className="space-y-4">
          <CmsField label="Title" id="mu-title" required>
            <input
              id="mu-title"
              required
              value={uploadMeta.title}
              onChange={(e) => setUploadMeta((p) => ({ ...p, title: e.target.value }))}
              className={CMS_INPUT_CLASS}
            />
          </CmsField>
          <CmsField label="File" id="mu-file" required>
            <input
              id="mu-file"
              type="file"
              required
              accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="mt-1 block w-full text-xs text-[#4b4e57] file:mr-3 file:rounded-full file:border-0 file:bg-[#f2ecff] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-[#4b29d6]"
            />
          </CmsField>
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Media Type" id="mu-type">
              <select
                id="mu-type"
                value={uploadMeta.mediaType}
                onChange={(e) => setUploadMeta((p) => ({ ...p, mediaType: e.target.value }))}
                className={CMS_INPUT_CLASS}
              >
                <option value="image">Image</option>
                <option value="banner">Banner</option>
                <option value="logo">Logo</option>
                <option value="video">Video</option>
              </select>
            </CmsField>
            <CmsField label="Category" id="mu-cat">
              <input
                id="mu-cat"
                value={uploadMeta.category}
                onChange={(e) => setUploadMeta((p) => ({ ...p, category: e.target.value }))}
                className={CMS_INPUT_CLASS}
              />
            </CmsField>
          </div>
          <CmsField label="Alt Text (for accessibility)" id="mu-alt">
            <input
              id="mu-alt"
              value={uploadMeta.altText}
              onChange={(e) => setUploadMeta((p) => ({ ...p, altText: e.target.value }))}
              className={CMS_INPUT_CLASS}
            />
          </CmsField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUploadModalOpen(false)} className="btn-m3-outlined px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-m3-primary px-5 py-2 text-xs font-semibold">
              {saving ? "Uploading..." : "Upload Asset"}
            </button>
          </div>
        </form>
      </CmsDialog>

      {/* External URL Modal */}
      <CmsDialog
        open={urlModalOpen}
        onClose={() => setUrlModalOpen(false)}
        title="Register External Media URL"
        subtitle="Only safe https://, http://, or relative /... paths are accepted."
        width="540px"
      >
        <form onSubmit={handleAddUrl} className="space-y-4">
          <CmsField label="Title" id="murl-title" required>
            <input id="murl-title" required value={urlForm.title} onChange={(e) => setUrlForm((p) => ({ ...p, title: e.target.value }))} className={CMS_INPUT_CLASS} />
          </CmsField>
          <CmsField label="Media URL" id="murl-url" required>
            <input id="murl-url" required placeholder="https://..." value={urlForm.url} onChange={(e) => setUrlForm((p) => ({ ...p, url: e.target.value }))} className={CMS_INPUT_CLASS} />
          </CmsField>
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Type" id="murl-type">
              <select id="murl-type" value={urlForm.mediaType} onChange={(e) => setUrlForm((p) => ({ ...p, mediaType: e.target.value }))} className={CMS_INPUT_CLASS}>
                <option value="image">Image</option>
                <option value="banner">Banner</option>
                <option value="logo">Logo</option>
                <option value="video">Video</option>
              </select>
            </CmsField>
            <CmsField label="Category" id="murl-cat">
              <input id="murl-cat" value={urlForm.category} onChange={(e) => setUrlForm((p) => ({ ...p, category: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
          </div>
          <CmsField label="Alt Text" id="murl-alt">
            <input id="murl-alt" value={urlForm.altText} onChange={(e) => setUrlForm((p) => ({ ...p, altText: e.target.value }))} className={CMS_INPUT_CLASS} />
          </CmsField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUrlModalOpen(false)} className="btn-m3-outlined px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-m3-primary px-5 py-2 text-xs font-semibold">
              {saving ? "Saving..." : "Save Media URL"}
            </button>
          </div>
        </form>
      </CmsDialog>
    </div>
  );
}
