import { memo, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Image as ImageIcon, Loader2, Trash2, Upload, X } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import type {
  CmsCaseStudyCardUpdatePayload,
  CmsCaseStudyRecord,
} from '../../types/caseStudies';

interface CmsCaseStudyCardModalProps {
  readonly item: CmsCaseStudyRecord | null;
  readonly saving: boolean;
  readonly onDiscard: () => void;
  readonly onSave: (
    item: CmsCaseStudyRecord,
    payload: CmsCaseStudyCardUpdatePayload,
  ) => Promise<void> | void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const CmsCaseStudyCardModal = memo(function CmsCaseStudyCardModal({
  item,
  saving,
  onDiscard,
  onSave,
}: CmsCaseStudyCardModalProps) {
  const [displayName, setDisplayName] = useState('');
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [thumbnailAlt, setThumbnailAlt] = useState('');
  const [thumbnailPreview, setThumbnailPreview] = useState('');
  const [thumbnailDataUrl, setThumbnailDataUrl] = useState<string | undefined>(undefined);
  const [iconPreview, setIconPreview] = useState<string | undefined>(undefined);
  const [iconDataUrl, setIconDataUrl] = useState<string | undefined>(undefined);
  const [clearIcon, setClearIcon] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const thumbInputRef = useRef<HTMLInputElement | null>(null);
  const iconInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!item) return;
    setDisplayName(item.displayName);
    setCompany(item.company);
    setTitle(item.title);
    setSummary(item.summary);
    setCtaLabel(item.ctaLabel);
    setThumbnailAlt(item.thumbnailAlt);
    setThumbnailPreview(item.thumbnailSrc);
    setThumbnailDataUrl(undefined);
    setIconPreview(item.iconSrc);
    setIconDataUrl(undefined);
    setClearIcon(false);
    setFormError(null);
  }, [item]);

  useEscapeKey(Boolean(item) && !saving, onDiscard);

  if (!item) return null;

  const handleImagePick = async (
    event: ChangeEvent<HTMLInputElement>,
    kind: 'thumbnail' | 'icon',
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!/^image\/(png|jpeg|webp|avif)$/i.test(file.type)) {
      setFormError('Please select a PNG, JPG, WebP, or AVIF image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError('Image must be 10 MB or smaller.');
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setFormError(null);
      if (kind === 'thumbnail') {
        setThumbnailPreview(dataUrl);
        setThumbnailDataUrl(dataUrl);
      } else {
        setIconPreview(dataUrl);
        setIconDataUrl(dataUrl);
        setClearIcon(false);
      }
    } catch {
      setFormError('Unable to read the selected image file.');
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanDisplayName = displayName.trim();
    const cleanCompany = company.trim();
    const cleanTitle = title.trim();
    const cleanSummary = summary.trim();
    const cleanCta = ctaLabel.trim();
    const cleanAlt = thumbnailAlt.trim();

    if (
      !cleanDisplayName ||
      !cleanCompany ||
      !cleanTitle ||
      !cleanSummary ||
      !cleanCta ||
      !cleanAlt
    ) {
      setFormError('All card fields are required.');
      return;
    }

    setFormError(null);
    void onSave(item, {
      displayName: cleanDisplayName,
      company: cleanCompany.toUpperCase(),
      title: cleanTitle,
      summary: cleanSummary,
      ctaLabel: cleanCta,
      thumbnailAlt: cleanAlt,
      ...(thumbnailDataUrl ? { thumbnailDataUrl } : {}),
      ...(iconDataUrl ? { iconDataUrl } : {}),
      ...(clearIcon ? { clearIcon: true } : {}),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cms-card-edit-title"
      data-testid="cms-case-study-card-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      <div
        className="fixed inset-0 bg-black/32 backdrop-blur-[4px]"
        onClick={() => {
          if (!saving) onDiscard();
        }}
        aria-hidden="true"
      />

      <input
        ref={thumbInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        onChange={(e) => void handleImagePick(e, 'thumbnail')}
        className="hidden"
      />
      <input
        ref={iconInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        onChange={(e) => void handleImagePick(e, 'icon')}
        className="hidden"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[780px] max-h-[90vh] flex flex-col rounded-[24px] bg-white border border-black/[0.08] shadow-[0_28px_70px_-18px_rgba(0,0,0,0.26)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-black/[0.06] shrink-0">
          <div className="min-w-0">
            <h2
              id="cms-card-edit-title"
              className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]"
            >
              Edit Selected Work card
            </h2>
            <p className="text-[12.5px] text-[#6E6E73] truncate">
              Updates the main showcase card on the homepage for {item.displayName}.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onDiscard}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-[#6E6E73] hover:text-[#111111] hover:bg-black/[0.05] transition-colors cursor-pointer shrink-0 disabled:opacity-40"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200/80 px-3.5 py-2.5 text-[13px] text-[#B91C1C]"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6">
            {/* Left Media Column */}
            <div className="space-y-4">
              <div>
                <p className="text-[12.5px] font-medium text-[#52525B] mb-2">
                  Project thumbnail
                </p>
                <div className="rounded-2xl bg-[#F5F5F7] border border-black/[0.06] overflow-hidden aspect-[560/392] flex items-center justify-center">
                  {thumbnailPreview ? (
                    <img
                      src={thumbnailPreview}
                      alt={thumbnailAlt || title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-7 h-7 text-[#A1A1AA]" aria-hidden="true" />
                  )}
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    if (thumbInputRef.current) {
                      thumbInputRef.current.value = '';
                      thumbInputRef.current.click();
                    }
                  }}
                  className="mt-2.5 w-full inline-flex items-center justify-center gap-2 h-9 px-3 rounded-xl border border-black/[0.1] bg-white hover:bg-[#F5F5F7] text-[12.5px] font-medium text-[#111111] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Replace thumbnail</span>
                </button>
              </div>

              {/* App Icon / Favicon */}
              <div className="pt-3 border-t border-black/[0.06]">
                <p className="text-[12.5px] font-medium text-[#52525B] mb-2">
                  App favicon
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#F5F5F7] border border-black/[0.08] overflow-hidden flex items-center justify-center shrink-0">
                    {iconPreview ? (
                      <img
                        src={iconPreview}
                        alt={`${displayName} icon`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-mono text-[11px] font-semibold text-[#6E6E73]">
                        {item.brandMonogram}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        if (iconInputRef.current) {
                          iconInputRef.current.value = '';
                          iconInputRef.current.click();
                        }
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border border-black/[0.1] bg-white hover:bg-[#F5F5F7] text-[12px] font-medium text-[#111111] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{iconPreview ? 'Change' : 'Upload'}</span>
                    </button>
                    {iconPreview && (
                      <button
                        type="button"
                        disabled={saving}
                        aria-label="Remove custom app favicon"
                        onClick={() => {
                          setIconPreview(undefined);
                          setIconDataUrl(undefined);
                          setClearIcon(true);
                        }}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-black/[0.09] text-[#6E6E73] hover:text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="cms-card-thumb-alt"
                  className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                >
                  Thumbnail alt text
                </label>
                <input
                  id="cms-card-thumb-alt"
                  type="text"
                  maxLength={240}
                  value={thumbnailAlt}
                  onChange={(e) => setThumbnailAlt(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-white border border-black/[0.1] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]/45 transition-colors"
                />
              </div>
            </div>

            {/* Right Text Fields Column */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="cms-card-display-name"
                    className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                  >
                    App name
                  </label>
                  <input
                    id="cms-card-display-name"
                    type="text"
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Aislemate"
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45 transition-colors"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cms-card-company"
                    className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                  >
                    Eyebrow label
                  </label>
                  <input
                    id="cms-card-company"
                    type="text"
                    maxLength={80}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="AISLEMATE"
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] font-mono text-[13px] uppercase text-[#111111] focus:outline-none focus:border-[#111111]/45 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cms-card-title"
                  className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                >
                  Card title
                </label>
                <input
                  id="cms-card-title"
                  type="text"
                  maxLength={180}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45 transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="cms-card-summary"
                    className="text-[12.5px] font-medium text-[#52525B]"
                  >
                    Card description
                  </label>
                  <span className="font-mono text-[11px] text-[#8E8E93] tabular-nums">
                    {summary.length}/650
                  </span>
                </div>
                <textarea
                  id="cms-card-summary"
                  rows={5}
                  maxLength={650}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45 transition-colors resize-y"
                />
              </div>

              <div>
                <label
                  htmlFor="cms-card-cta"
                  className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                >
                  Button label
                </label>
                <input
                  id="cms-card-cta"
                  type="text"
                  maxLength={48}
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="View case study"
                  className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45 transition-colors"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-black/[0.06] bg-[#FAFAFB] shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={onDiscard}
            className="h-10 px-4 rounded-xl border border-black/[0.1] bg-white hover:bg-[#F5F5F7] text-[13.5px] font-medium text-[#111111] transition-colors cursor-pointer disabled:opacity-50"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={saving}
            data-testid="cms-card-save-btn"
            className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#111111] hover:bg-[#27272A] text-white text-[13.5px] font-medium transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            <span>{saving ? 'Saving…' : 'Save changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
});
