import { memo, useEffect, useState, type FormEvent } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import type { CmsAssetEssentials, CmsAssetFolderId } from '../../server/cmsAssets';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export interface EditableCmsAssetItem {
  readonly id: string;
  readonly filename: string;
  readonly folder: CmsAssetFolderId;
  readonly url: string;
  readonly thumbUrl?: string;
  readonly thumbSizeBytes?: number;
  readonly hoverUrl?: string;
  readonly hoverSizeBytes?: number;
  readonly description: string;
  readonly altText: string;
  readonly format: string;
  readonly sizeBytes: number;
  readonly width: number;
  readonly height: number;
  readonly deletable: boolean;
  readonly essentials?: CmsAssetEssentials;
}

export interface CmsAssetEditDraft {
  readonly description: string;
  readonly altText: string;
  readonly essentials?: CmsAssetEssentials;
}

interface CmsAssetEditModalProps {
  readonly item: EditableCmsAssetItem | null;
  readonly saving: boolean;
  readonly onDiscard: () => void;
  readonly onSave: (item: EditableCmsAssetItem, draft: CmsAssetEditDraft) => Promise<void>;
  readonly onTriggerReplace?: (item: EditableCmsAssetItem) => void;
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDimensions(width: number, height: number): string {
  if (!width || !height) return '—';
  return `${width} × ${height} px`;
}

export const CmsAssetEditModal = memo(function CmsAssetEditModal({
  item,
  saving,
  onDiscard,
  onSave,
  onTriggerReplace,
}: CmsAssetEditModalProps) {
  const [description, setDescription] = useState('');
  const [altText, setAltText] = useState('');
  const [polaroidCaption, setPolaroidCaption] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [highlightBadge, setHighlightBadge] = useState('');
  const [role, setRole] = useState('');
  const [timeline, setTimeline] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [previewFallback, setPreviewFallback] = useState(false);

  useEffect(() => {
    if (!item) return;
    setDescription(item.description);
    setAltText(item.altText);
    setPolaroidCaption(item.essentials?.polaroidCaption ?? '');
    setLocationLabel(item.essentials?.locationLabel ?? '');
    setHighlightBadge(item.essentials?.highlightBadge ?? '');
    setRole(item.essentials?.role ?? '');
    setTimeline(item.essentials?.timeline ?? '');
    setValidationError(null);
    setPreviewFallback(false);
  }, [item]);

  useEscapeKey(Boolean(item) && !saving, onDiscard);

  if (!item) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const cleanDesc = description.trim();
    const cleanAlt = altText.trim();

    if (!cleanDesc) {
      setValidationError('Description is required.');
      return;
    }
    if (!cleanAlt) {
      setValidationError('Alt text is required for accessibility.');
      return;
    }

    setValidationError(null);

    const essentials: CmsAssetEssentials | undefined =
      item.folder === 'hero-polaroid'
        ? {
            polaroidCaption: polaroidCaption.trim() || undefined,
            locationLabel: locationLabel.trim() || undefined,
          }
        : item.folder === 'projects'
          ? {
              displayName: item.essentials?.displayName,
              highlightBadge: highlightBadge.trim() || undefined,
              role: role.trim() || undefined,
              timeline: timeline.trim() || undefined,
            }
          : undefined;

    await onSave(item, {
      description: cleanDesc,
      altText: cleanAlt,
      essentials,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cms-edit-modal-title"
      data-testid="cms-asset-edit-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Subtle Apple frosted backdrop */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-[4px]"
        onClick={() => {
          if (!saving) onDiscard();
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[540px] max-h-[90vh] flex flex-col rounded-[24px] bg-white border border-black/[0.08] shadow-[0_28px_70px_-18px_rgba(0,0,0,0.24)] overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-black/[0.06] shrink-0">
          <div className="min-w-0">
            <h2
              id="cms-edit-modal-title"
              className="text-[16px] font-semibold tracking-[-0.02em] text-[#111111] truncate"
            >
              Edit asset
            </h2>
            <p className="font-mono text-[11.5px] text-[#8E8E93] truncate">
              {item.filename}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onDiscard}
            aria-label="Close edit modal"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#6E6E73] hover:text-[#111111] hover:bg-black/[0.05] transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-5"
          noValidate
        >
          {/* Asset Preview with small written frame dimensions */}
          <div className="relative rounded-[18px] bg-[#F5F5F7] border border-black/[0.06] overflow-hidden flex items-center justify-center h-[210px] p-4">
            <img
              src={
                previewFallback
                  ? item.thumbUrl || item.url
                  : item.hoverUrl || item.url
              }
              alt={altText || item.description}
              referrerPolicy="no-referrer"
              onError={() => {
                if (!previewFallback && item.hoverUrl && item.hoverUrl !== (item.thumbUrl || item.url)) {
                  setPreviewFallback(true);
                }
              }}
              className="max-h-full max-w-full rounded-xl object-contain shadow-[0_6px_20px_-6px_rgba(0,0,0,0.14)]"
            />

            {/* Small subtle dimension written in corner of preview */}
            <span
              data-testid="cms-edit-preview-dimensions"
              className="absolute bottom-2.5 left-3 rounded-lg bg-white/88 backdrop-blur-md border border-black/[0.07] px-2.5 py-1 font-mono text-[11px] font-medium text-[#3A3A3C] tabular-nums"
            >
              {formatDimensions(item.width, item.height)}
            </span>

            {onTriggerReplace && (
              <button
                type="button"
                disabled={saving}
                onClick={() => onTriggerReplace(item)}
                className="absolute bottom-2.5 right-3 inline-flex items-center gap-1.5 rounded-lg bg-white/88 hover:bg-white backdrop-blur-md border border-black/[0.08] px-2.5 py-1 text-[11.5px] font-medium text-[#111111] transition-colors cursor-pointer"
              >
                <Upload className="w-3 h-3" aria-hidden="true" />
                <span>Replace image</span>
              </button>
            )}
          </div>

          {/* Primary Editable Fields */}
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="cms-edit-description"
                  className="text-[12.5px] font-medium text-[#1D1D1F]"
                >
                  {item.folder === 'photo-wall'
                    ? 'Description (hover caption)'
                    : 'Description'}
                </label>
                <span className="font-mono text-[11px] text-[#8E8E93] tabular-nums">
                  {description.length}/{item.folder === 'photo-wall' ? 140 : 160}
                </span>
              </div>
              <input
                id="cms-edit-description"
                data-testid="cms-edit-description-input"
                type="text"
                maxLength={item.folder === 'photo-wall' ? 140 : 160}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write a short description"
                className="w-full h-10 px-3.5 rounded-xl bg-[#F5F5F7]/80 border border-black/[0.08] text-[13.5px] text-[#111111] placeholder:text-[#9A9AA0] focus:outline-none focus:bg-white focus:border-[#111111]/40 transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="cms-edit-alt"
                  className="text-[12.5px] font-medium text-[#1D1D1F]"
                >
                  Alt text
                </label>
                <span className="font-mono text-[11px] text-[#8E8E93] tabular-nums">
                  {altText.length}/240
                </span>
              </div>
              <textarea
                id="cms-edit-alt"
                data-testid="cms-edit-alt-input"
                rows={2}
                maxLength={240}
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="Describe what appears in this image for accessibility and SEO"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7]/80 border border-black/[0.08] text-[13.5px] leading-[1.5] text-[#111111] placeholder:text-[#9A9AA0] focus:outline-none focus:bg-white focus:border-[#111111]/40 transition-colors resize-none"
              />
            </div>

            {/* Folder-Specific Editable Essentials */}
            {item.folder === 'hero-polaroid' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div>
                  <label
                    htmlFor="cms-edit-polaroid-caption"
                    className="block text-[12.5px] font-medium text-[#1D1D1F] mb-1.5"
                  >
                    Polaroid caption
                  </label>
                  <input
                    id="cms-edit-polaroid-caption"
                    type="text"
                    maxLength={60}
                    value={polaroidCaption}
                    onChange={(e) => setPolaroidCaption(e.target.value)}
                    placeholder="me_01.jpg"
                    className="w-full h-10 px-3.5 rounded-xl bg-[#F5F5F7]/80 border border-black/[0.08] font-mono text-[13px] text-[#111111] focus:outline-none focus:bg-white focus:border-[#111111]/40 transition-colors"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cms-edit-location-label"
                    className="block text-[12.5px] font-medium text-[#1D1D1F] mb-1.5"
                  >
                    Location label
                  </label>
                  <input
                    id="cms-edit-location-label"
                    type="text"
                    maxLength={80}
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="Based in India"
                    className="w-full h-10 px-3.5 rounded-xl bg-[#F5F5F7]/80 border border-black/[0.08] text-[13.5px] text-[#111111] focus:outline-none focus:bg-white focus:border-[#111111]/40 transition-colors"
                  />
                </div>
              </div>
            )}

            {item.folder === 'projects' && (
              <div className="space-y-3.5 pt-1">
                <div>
                  <label
                    htmlFor="cms-edit-highlight"
                    className="block text-[12.5px] font-medium text-[#1D1D1F] mb-1.5"
                  >
                    Highlight metric
                  </label>
                  <input
                    id="cms-edit-highlight"
                    type="text"
                    maxLength={100}
                    value={highlightBadge}
                    onChange={(e) => setHighlightBadge(e.target.value)}
                    placeholder="e.g. 80+ Screens · 12 End-to-End Flows"
                    className="w-full h-10 px-3.5 rounded-xl bg-[#F5F5F7]/80 border border-black/[0.08] text-[13.5px] text-[#111111] focus:outline-none focus:bg-white focus:border-[#111111]/40 transition-colors"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="cms-edit-role"
                      className="block text-[12.5px] font-medium text-[#1D1D1F] mb-1.5"
                    >
                      Role
                    </label>
                    <input
                      id="cms-edit-role"
                      type="text"
                      maxLength={80}
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bg-[#F5F5F7]/80 border border-black/[0.08] text-[13.5px] text-[#111111] focus:outline-none focus:bg-white focus:border-[#111111]/40 transition-colors"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cms-edit-timeline"
                      className="block text-[12.5px] font-medium text-[#1D1D1F] mb-1.5"
                    >
                      Timeline
                    </label>
                    <input
                      id="cms-edit-timeline"
                      type="text"
                      maxLength={60}
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bg-[#F5F5F7]/80 border border-black/[0.08] text-[13.5px] text-[#111111] focus:outline-none focus:bg-white focus:border-[#111111]/40 transition-colors"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Read-only Technical File Essentials */}
            <div className="rounded-2xl bg-[#FAFAFB] border border-black/[0.06] px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <p className="text-[11px] font-medium text-[#8E8E93]">Dimensions</p>
                <p className="mt-0.5 font-mono text-[12px] font-medium text-[#111111] tabular-nums">
                  {formatDimensions(item.width, item.height)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#8E8E93]">Format</p>
                <p className="mt-0.5 font-mono text-[12px] font-medium text-[#111111] uppercase">
                  {item.format}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#8E8E93]">File size</p>
                <p className="mt-0.5 font-mono text-[12px] font-medium text-[#111111] tabular-nums">
                  {formatFileSize(item.sizeBytes)}
                </p>
                {item.thumbSizeBytes !== undefined && item.hoverSizeBytes !== undefined && (
                  <p className="mt-0.5 font-mono text-[10.5px] text-[#6E6E73] tabular-nums">
                    WebP {formatFileSize(item.thumbSizeBytes)} · AVIF {formatFileSize(item.hoverSizeBytes)}
                  </p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#8E8E93]">Folder</p>
                <p className="mt-0.5 font-mono text-[12px] font-medium text-[#111111] truncate">
                  {item.folder}
                </p>
              </div>
            </div>

            {validationError && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200/80 px-3.5 py-2 text-[12.5px] font-medium text-red-700"
              >
                {validationError}
              </p>
            )}
          </div>

          {/* Footer: Discard & Save */}
          <div className="pt-3 border-t border-black/[0.06] flex items-center justify-end gap-2.5">
            <button
              type="button"
              data-testid="cms-edit-discard-btn"
              disabled={saving}
              onClick={onDiscard}
              className="h-10 px-4 rounded-xl border border-black/[0.1] bg-white hover:bg-[#F5F5F7] text-[13.5px] font-medium text-[#111111] transition-colors cursor-pointer disabled:opacity-50"
            >
              Discard
            </button>
            <button
              type="submit"
              data-testid="cms-edit-save-btn"
              disabled={saving}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#111111] hover:bg-black text-white text-[13.5px] font-medium transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>{saving ? 'Saving…' : 'Save'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
