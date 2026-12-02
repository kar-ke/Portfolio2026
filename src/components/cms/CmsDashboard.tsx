import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  ArrowLeft,
  ChevronRight,
  FileText,
  Folder,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MoreVertical,
  Pencil,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PHOTO_WALL_ALT_TEXTS,
  PHOTO_WALL_IMAGES,
  PHOTO_WALL_NOTES,
} from '../../config/hobbies';
import {
  HERO_PORTRAIT_ALT,
  HERO_PORTRAIT_CAPTION,
  HERO_PORTRAIT_DESCRIPTION,
  HERO_PORTRAIT_SRC,
  PORTFOLIO_COPY,
  SELECTED_WORK_PROJECTS,
} from '../../config/portfolio';
import { IMAGE_MANIFEST } from '../../generated/imageManifest';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import type { CmsAssetEssentials, CmsAssetFolderId } from '../../server/cmsAssets';
import { CmsAnalyticsSection } from './CmsAnalyticsSection';
import { CmsCaseStudiesSection } from './CmsCaseStudiesSection';
import {
  CmsAssetEditModal,
  type CmsAssetEditDraft,
  type EditableCmsAssetItem,
} from './CmsAssetEditModal';

export type CmsSectionId = 'dashboard' | 'case-studies' | 'assets' | 'settings';
export type CmsDashboardAssetItem = EditableCmsAssetItem;

interface CmsAssetsSummaryPayload {
  readonly photoWall: CmsDashboardAssetItem[];
  readonly heroPolaroid: CmsDashboardAssetItem[];
  readonly projects: CmsDashboardAssetItem[];
  readonly totalBytes: number;
  readonly writable: boolean;
}

interface CmsDashboardProps {
  readonly username: string;
  readonly sessionToken: string;
  readonly staticPreviewMode: boolean;
  readonly envManaged: boolean;
  readonly onLogout: () => void;
  readonly onBackToPortfolio?: () => void;
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDimensions(width: number, height: number): string {
  if (!width || !height) return '—';
  return `${width} × ${height}`;
}

function buildStaticFallbackSummary(): CmsAssetsSummaryPayload {
  const photoWall: CmsDashboardAssetItem[] = PHOTO_WALL_IMAGES.map((url, idx) => {
    const manifestEntry = IMAGE_MANIFEST[url];
    const variant = manifestEntry?.variants[0];
    const filename = url.split('/').pop() ?? `photo-${idx + 1}.avif`;
    const thumbUrl = manifestEntry?.thumbSrc ?? manifestEntry?.defaultSrc ?? url;
    const hoverUrl = manifestEntry?.hoverSrc ?? manifestEntry?.defaultAvifSrc ?? url;
    const thumbSizeBytes = manifestEntry?.thumbBytes ?? variant?.webpBytes;
    const hoverSizeBytes =
      manifestEntry?.hoverBytes ??
      manifestEntry?.variants[manifestEntry.variants.length - 1]?.avifBytes ??
      variant?.avifBytes;
    const hasPair = Boolean(manifestEntry?.thumbSrc && manifestEntry?.hoverSrc);
    const ext = filename.split('.').pop()?.toUpperCase();
    const format = hasPair ? 'WEBP + AVIF' : ext === 'JPEG' ? 'JPG' : ext || 'AVIF';
    const desc = PHOTO_WALL_NOTES[idx] ?? 'Off the screen';
    return {
      id: filename,
      filename,
      folder: 'photo-wall',
      url: thumbUrl,
      thumbUrl,
      thumbSizeBytes,
      hoverUrl,
      hoverSizeBytes,
      description: desc,
      altText: PHOTO_WALL_ALT_TEXTS[idx] ?? desc,
      format,
      sizeBytes:
        (thumbSizeBytes ?? 0) + (hoverSizeBytes ?? 0) ||
        variant?.jpgBytes ||
        variant?.avifBytes ||
        variant?.pngBytes ||
        0,
      width: manifestEntry?.width ?? 600,
      height: manifestEntry?.height ?? 600,
      deletable: true,
    };
  });

  const heroEntry = IMAGE_MANIFEST[HERO_PORTRAIT_SRC];
  const heroVariant = heroEntry?.variants[heroEntry.variants.length - 1];
  const heroPolaroid: CmsDashboardAssetItem[] = [
    {
      id: 'hero-polaroid',
      filename: HERO_PORTRAIT_SRC.split('/').pop() ?? 'hero.png',
      folder: 'hero-polaroid',
      url: HERO_PORTRAIT_SRC,
      description: HERO_PORTRAIT_DESCRIPTION,
      altText: HERO_PORTRAIT_ALT,
      format: 'PNG',
      sizeBytes: heroVariant?.pngBytes ?? 0,
      width: heroEntry?.width ?? 0,
      height: heroEntry?.height ?? 0,
      deletable: false,
      essentials: {
        polaroidCaption: HERO_PORTRAIT_CAPTION,
        locationLabel: PORTFOLIO_COPY.locationLabel,
      },
    },
  ];

  const projects: CmsDashboardAssetItem[] = SELECTED_WORK_PROJECTS.map((project) => {
    const entry = IMAGE_MANIFEST[project.thumbnailSrc];
    const variant = entry?.variants[entry.variants.length - 1];
    return {
      id: project.id,
      filename: project.thumbnailSrc.split('/').pop() ?? `${project.id}.png`,
      folder: 'projects',
      url: project.thumbnailSrc,
      description: project.title,
      altText: project.thumbnailAlt,
      format: 'PNG',
      sizeBytes: variant?.pngBytes ?? 0,
      width: entry?.width ?? 0,
      height: entry?.height ?? 0,
      deletable: false,
      essentials: {
        displayName: project.displayName,
        highlightBadge: project.highlightBadge,
        role: project.role,
        timeline: project.timeline,
      },
    };
  });

  const totalBytes = [...photoWall, ...heroPolaroid, ...projects].reduce(
    (sum, item) => sum + item.sizeBytes,
    0,
  );

  return {
    photoWall,
    heroPolaroid,
    projects,
    totalBytes,
    writable: false,
  };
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

function readImageNaturalDimensions(
  objectUrl: string,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = objectUrl;
  });
}

const FOLDER_META: Record<
  CmsAssetFolderId,
  { readonly title: string; readonly subtitle: string }
> = {
  'photo-wall': {
    title: 'Photo Wall',
    subtitle: 'Personal gallery tiles shown in Other World',
  },
  'hero-polaroid': {
    title: 'Hero Polaroid',
    subtitle: 'Primary portrait featured on the hero stage',
  },
  projects: {
    title: 'Projects',
    subtitle: 'Selected work showcase thumbnails',
  },
};

export const CmsDashboard = memo(function CmsDashboard({
  username,
  sessionToken,
  staticPreviewMode,
  envManaged,
  onLogout,
  onBackToPortfolio,
}: CmsDashboardProps) {
  const [activeSection, setActiveSection] = useState<CmsSectionId>('dashboard');
  const [activeFolder, setActiveFolder] = useState<CmsAssetFolderId | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [assets, setAssets] = useState<CmsAssetsSummaryPayload | null>(null);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<CmsDashboardAssetItem | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] =
    useState<CmsDashboardAssetItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [toast, setToast] = useState<{
    readonly message: string;
    readonly tone: 'neutral' | 'error';
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetRef = useRef<CmsDashboardAssetItem | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'neutral' | 'error' = 'neutral') => {
      setToast({ message, tone });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 3400);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadAssetsSummary = useCallback(async () => {
    setLoadingAssets(true);
    setLoadError(null);

    if (staticPreviewMode || sessionToken === 'static-preview-session') {
      setAssets(buildStaticFallbackSummary());
      setLoadingAssets(false);
      return;
    }

    try {
      const response = await fetch('/api/cms/assets/summary', {
        headers: { Authorization: `Bearer ${sessionToken}` },
        cache: 'no-store',
      });
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('application/json')) {
        setAssets(buildStaticFallbackSummary());
        return;
      }
      const data = (await response.json()) as CmsAssetsSummaryPayload;
      setAssets(data);
    } catch {
      setLoadError('Unable to load portfolio assets. Showing bundled manifest.');
      setAssets(buildStaticFallbackSummary());
    } finally {
      setLoadingAssets(false);
    }
  }, [sessionToken, staticPreviewMode]);

  useEffect(() => {
    void loadAssetsSummary();
  }, [loadAssetsSummary]);

  // Close row dropdown menu on outside click
  useEffect(() => {
    if (!openMenuId) return;
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-cms-row-menu="true"]')) return;
      setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [openMenuId]);

  useEscapeKey(Boolean(openMenuId), () => setOpenMenuId(null));
  useEscapeKey(Boolean(confirmDeleteItem) && !deleting, () =>
    setConfirmDeleteItem(null),
  );
  useEscapeKey(mobileSidebarOpen, () => setMobileSidebarOpen(false));

  const applyItemUpdate = useCallback(
    (
      folder: CmsAssetFolderId,
      targetId: string,
      updatedItem: CmsDashboardAssetItem,
    ) => {
      setAssets((prev) => {
        if (!prev) return prev;
        const replaceIn = (list: CmsDashboardAssetItem[]) =>
          list.map((entry) => (entry.id === targetId ? updatedItem : entry));
        const nextPhotoWall =
          folder === 'photo-wall' ? replaceIn(prev.photoWall) : prev.photoWall;
        const nextHero =
          folder === 'hero-polaroid' ? replaceIn(prev.heroPolaroid) : prev.heroPolaroid;
        const nextProjects =
          folder === 'projects' ? replaceIn(prev.projects) : prev.projects;
        return {
          ...prev,
          photoWall: nextPhotoWall,
          heroPolaroid: nextHero,
          projects: nextProjects,
          totalBytes: [...nextPhotoWall, ...nextHero, ...nextProjects].reduce(
            (sum, item) => sum + item.sizeBytes,
            0,
          ),
        };
      });
      setEditingItem((prev) => (prev && prev.id === targetId ? updatedItem : prev));
    },
    [],
  );

  const navigateSection = useCallback((section: CmsSectionId) => {
    setActiveSection(section);
    setActiveFolder(null);
    setSearchQuery('');
    setOpenMenuId(null);
    setMobileSidebarOpen(false);
  }, []);

  const openFolder = useCallback((folder: CmsAssetFolderId) => {
    setActiveSection('assets');
    setActiveFolder(folder);
    setSearchQuery('');
    setOpenMenuId(null);
    setMobileSidebarOpen(false);
  }, []);

  const triggerReplaceFilePicker = useCallback((item: CmsDashboardAssetItem) => {
    setOpenMenuId(null);
    replaceTargetRef.current = item;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  }, []);

  const triggerPhotoWallUploadPicker = useCallback(() => {
    if (uploadInputRef.current) {
      uploadInputRef.current.value = '';
      uploadInputRef.current.click();
    }
  }, []);

  const handlePhotoWallUploadFiles = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files ?? []);
      if (files.length === 0) return;

      const validFiles = files.filter(
        (f) => /^image\/(png|jpeg|webp|avif)$/i.test(f.type) && f.size <= 10 * 1024 * 1024,
      );
      if (validFiles.length === 0) {
        showToast('Please select PNG, JPG, WebP, or AVIF images (max 10 MB each).', 'error');
        return;
      }

      setUploadingPhotos(true);
      try {
        if (!assets?.writable) {
          showToast(
            'Run the Node server to save uploaded Photo Wall images directly to disk.',
            'error',
          );
          return;
        }

        let uploadedCount = 0;
        const createdItems: CmsDashboardAssetItem[] = [];

        for (const file of validFiles) {
          const dataUrl = await readFileAsDataUrl(file);
          const response = await fetch('/api/cms/assets/photo-wall/upload', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionToken}`,
            },
            body: JSON.stringify({ dataUrl }),
          });
          const payload = (await response.json()) as {
            item?: CmsDashboardAssetItem;
            error?: string;
          };
          if (response.ok && payload.item) {
            createdItems.push(payload.item);
            uploadedCount += 1;
          }
        }

        if (createdItems.length > 0) {
          setAssets((prev) => {
            if (!prev) return prev;
            const nextPhotoWall = [...prev.photoWall, ...createdItems];
            return {
              ...prev,
              photoWall: nextPhotoWall,
              totalBytes: [...nextPhotoWall, ...prev.heroPolaroid, ...prev.projects].reduce(
                (sum, item) => sum + item.sizeBytes,
                0,
              ),
            };
          });
          showToast(
            uploadedCount === 1
              ? '1 photo saved as WebP thumbnail (<50 KB) + HD AVIF hover copy.'
              : `${uploadedCount} photos saved as paired WebP thumbnails + HD AVIF hover copies.`,
          );
        } else {
          showToast('Could not upload the selected images.', 'error');
        }
      } catch {
        showToast('Network error while uploading photos.', 'error');
      } finally {
        setUploadingPhotos(false);
      }
    },
    [assets?.writable, sessionToken, showToast],
  );

  const handleReplacementFileSelected = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      const target = replaceTargetRef.current;
      replaceTargetRef.current = null;
      if (!file || !target) return;

      if (!/^image\/(png|jpeg|webp|avif)$/i.test(file.type)) {
        showToast('Please select a PNG, JPG, WebP, or AVIF image file.', 'error');
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        showToast('Image must be 10 MB or smaller.', 'error');
        return;
      }

      setBusyAssetId(target.id);
      try {
        const dataUrl = await readFileAsDataUrl(file);

        // Static preview mode (no Node server running)
        if (!assets?.writable) {
          const previewUrl = URL.createObjectURL(file);
          const dims = await readImageNaturalDimensions(previewUrl);
          const updatedItem: CmsDashboardAssetItem = {
            ...target,
            url: previewUrl,
            thumbUrl: previewUrl,
            hoverUrl: previewUrl,
            sizeBytes: file.size,
            width: dims.width || target.width,
            height: dims.height || target.height,
            format: target.folder === 'photo-wall' ? 'WEBP + AVIF' : 'AVIF',
          };
          applyItemUpdate(target.folder, target.id, updatedItem);
          showToast(
            'Preview updated locally. Run the Node server to convert and write AVIF assets to disk.',
          );
          return;
        }

        const endpoint =
          target.folder === 'photo-wall'
            ? `/api/cms/assets/photo-wall/${encodeURIComponent(target.filename)}/replace`
            : `/api/cms/assets/core/${encodeURIComponent(target.id)}/replace`;

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({ dataUrl }),
        });

        const payload = (await response.json()) as {
          item?: CmsDashboardAssetItem;
          error?: string;
        };

        if (!response.ok || !payload.item) {
          showToast(payload.error || 'Could not replace image asset.', 'error');
          return;
        }

        applyItemUpdate(target.folder, target.id, payload.item);
        showToast(
          target.folder === 'photo-wall'
            ? 'Replaced and saved as WebP thumbnail + HD AVIF hover copy.'
            : 'Image converted to AVIF and saved to codebase assets.',
        );
      } catch {
        showToast('Failed to replace image asset. Please try again.', 'error');
      } finally {
        setBusyAssetId(null);
      }
    },
    [applyItemUpdate, assets?.writable, sessionToken, showToast],
  );

  const handleSaveAssetEdit = useCallback(
    async (target: CmsDashboardAssetItem, draft: CmsAssetEditDraft) => {
      setSavingEdit(true);
      try {
        if (!assets?.writable) {
          const updatedLocal: CmsDashboardAssetItem = {
            ...target,
            description: draft.description,
            altText: draft.altText,
            essentials: draft.essentials
              ? ({ ...target.essentials, ...draft.essentials } as CmsAssetEssentials)
              : target.essentials,
          };
          applyItemUpdate(target.folder, target.id, updatedLocal);
          setEditingItem(null);
          showToast(
            'Saved in preview session. Run the Node server to write changes to codebase files.',
          );
          return;
        }

        const endpoint =
          target.folder === 'photo-wall'
            ? `/api/cms/assets/photo-wall/${encodeURIComponent(target.filename)}`
            : `/api/cms/assets/core/${encodeURIComponent(target.id)}`;

        const response = await fetch(endpoint, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({
            description: draft.description,
            altText: draft.altText,
            ...(draft.essentials ? { essentials: draft.essentials } : {}),
          }),
        });

        const payload = (await response.json()) as {
          item?: CmsDashboardAssetItem;
          error?: string;
        };

        if (!response.ok || !payload.item) {
          showToast(payload.error || 'Could not save asset details.', 'error');
          return;
        }

        applyItemUpdate(target.folder, target.id, payload.item);
        setEditingItem(null);
        showToast('Asset details saved to codebase.');
      } catch {
        showToast('Network error while saving asset details.', 'error');
      } finally {
        setSavingEdit(false);
      }
    },
    [applyItemUpdate, assets?.writable, sessionToken, showToast],
  );

  const handleConfirmDelete = useCallback(async () => {
    const target = confirmDeleteItem;
    if (!target || deleting) return;

    setDeleting(true);
    try {
      if (!assets?.writable) {
        setAssets((prev) => {
          if (!prev) return prev;
          const nextPhotoWall = prev.photoWall.filter((item) => item.id !== target.id);
          return {
            ...prev,
            photoWall: nextPhotoWall,
            totalBytes: [...nextPhotoWall, ...prev.heroPolaroid, ...prev.projects].reduce(
              (sum, item) => sum + item.sizeBytes,
              0,
            ),
          };
        });
        setConfirmDeleteItem(null);
        showToast(
          'Removed in preview session. Run the Node server to delete files from disk.',
        );
        return;
      }

      const response = await fetch(
        `/api/cms/assets/photo-wall/${encodeURIComponent(target.filename)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
          },
        },
      );

      const payload = (await response.json()) as {
        deleted?: boolean;
        error?: string;
      };

      if (!response.ok || !payload.deleted) {
        showToast(payload.error || 'Could not delete asset from codebase.', 'error');
        return;
      }

      setAssets((prev) => {
        if (!prev) return prev;
        const nextPhotoWall = prev.photoWall.filter((item) => item.id !== target.id);
        return {
          ...prev,
          photoWall: nextPhotoWall,
          totalBytes: [...nextPhotoWall, ...prev.heroPolaroid, ...prev.projects].reduce(
            (sum, item) => sum + item.sizeBytes,
            0,
          ),
        };
      });
      setConfirmDeleteItem(null);
      showToast('Photo permanently deleted from codebase assets.');
    } catch {
      showToast('Network error while deleting asset.', 'error');
    } finally {
      setDeleting(false);
    }
  }, [assets?.writable, confirmDeleteItem, deleting, sessionToken, showToast]);

  const currentFolderItems = useMemo(() => {
    if (!assets || !activeFolder) return [];
    const list =
      activeFolder === 'photo-wall'
        ? assets.photoWall
        : activeFolder === 'hero-polaroid'
          ? assets.heroPolaroid
          : assets.projects;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.description.toLowerCase().includes(q) ||
        item.altText.toLowerCase().includes(q) ||
        item.filename.toLowerCase().includes(q) ||
        item.format.toLowerCase().includes(q) ||
        `${item.width}x${item.height}`.includes(q),
    );
  }, [activeFolder, assets, searchQuery]);

  const folderCards = useMemo(() => {
    const pw = assets?.photoWall ?? [];
    const hp = assets?.heroPolaroid ?? [];
    const pr = assets?.projects ?? [];
    const sumSize = (items: readonly CmsDashboardAssetItem[]) =>
      items.reduce((acc, item) => acc + item.sizeBytes, 0);

    const formatSummary = (
      items: readonly CmsDashboardAssetItem[],
      fallback: string,
    ): string => {
      const unique = Array.from(new Set(items.map((item) => item.format).filter(Boolean)));
      return unique.length > 0 ? unique.join(' · ') : fallback;
    };

    return [
      {
        id: 'photo-wall' as const,
        title: FOLDER_META['photo-wall'].title,
        subtitle: FOLDER_META['photo-wall'].subtitle,
        count: pw.length,
        formatLabel: pw[0]?.format ?? 'WEBP + AVIF',
        sizeBytes: sumSize(pw),
        previews: pw.slice(0, 4).map((item) => item.thumbUrl ?? item.url),
      },
      {
        id: 'hero-polaroid' as const,
        title: FOLDER_META['hero-polaroid'].title,
        subtitle: FOLDER_META['hero-polaroid'].subtitle,
        count: hp.length,
        formatLabel: formatSummary(hp, 'AVIF'),
        sizeBytes: sumSize(hp),
        previews: hp.slice(0, 1).map((item) => item.url),
      },
      {
        id: 'projects' as const,
        title: FOLDER_META.projects.title,
        subtitle: FOLDER_META.projects.subtitle,
        count: pr.length,
        formatLabel: formatSummary(pr, 'AVIF'),
        sizeBytes: sumSize(pr),
        previews: pr.slice(0, 4).map((item) => item.url),
      },
    ];
  }, [assets]);

  const totalAssetCount =
    (assets?.photoWall.length ?? 0) +
    (assets?.heroPolaroid.length ?? 0) +
    (assets?.projects.length ?? 0);

  const navItems: readonly {
    readonly id: CmsSectionId;
    readonly label: string;
    readonly icon: typeof LayoutDashboard;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'case-studies', label: 'Case Studies', icon: FileText },
    { id: 'assets', label: 'Assets', icon: Folder },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-black/[0.06]">
        <div className="inline-flex items-center gap-2.5 min-w-0">
          <span className="text-[16px] font-bold tracking-[-0.03em] text-[#111111] whitespace-nowrap">
            {PORTFOLIO_COPY.brandName}
          </span>
          <span className="h-3.5 w-px bg-black/[0.12] shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] font-medium tracking-[0.08em] text-[#6E6E73] whitespace-nowrap">
            CMS
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#6E6E73] hover:text-[#111111] hover:bg-black/[0.05] cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Primary Sidebar Navigation */}
      <nav aria-label="CMS navigation" className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`cms-nav-${item.id}`}
              onClick={() => navigateSection(item.id)}
              className={[
                'w-full flex items-center gap-3 h-10 px-3 rounded-xl text-[14px] font-medium tracking-[-0.01em] transition-colors cursor-pointer whitespace-nowrap',
                isActive
                  ? 'bg-[#111111] text-white'
                  : 'text-[#52525B] hover:text-[#111111] hover:bg-black/[0.045]',
              ].join(' ')}
            >
              <Icon
                className="w-[17px] h-[17px] shrink-0"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Sign out section */}
      <div className="mt-auto border-t border-black/[0.06] p-3 space-y-1">
        <div className="px-3 py-2">
          <p className="text-[13px] font-semibold text-[#111111] truncate">
            Karthikeyan
          </p>
          <p className="font-mono text-[11.5px] text-[#6E6E73] truncate">
            {username}
          </p>
        </div>

        <button
          type="button"
          data-testid="cms-logout-btn"
          onClick={onLogout}
          className="w-full flex items-center gap-3 h-10 px-3 rounded-xl text-[13.5px] font-medium text-[#52525B] hover:text-[#DC2626] hover:bg-red-50/80 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-[17px] h-[17px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-testid="cms-dashboard"
      className="min-h-screen w-full bg-[#FBFBFD] text-[#111111] flex selection:bg-black selection:text-white"
    >
      {/* Hidden system file manager input for Replace action */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        onChange={handleReplacementFileSelected}
        className="hidden"
        data-testid="cms-replace-file-input"
      />
      {/* Hidden multi-file picker for uploading new Photo Wall photos */}
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/avif"
        onChange={handlePhotoWallUploadFiles}
        className="hidden"
        data-testid="cms-upload-photo-wall-input"
      />

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-[244px] lg:shrink-0 lg:flex-col bg-white border-r border-black/[0.07] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/25 backdrop-blur-[2px]"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] bg-white border-r border-black/[0.08] h-full shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar with Breadcrumbs + Single Primary Return Link */}
        <header className="sticky top-0 z-20 h-16 bg-[#FBFBFD]/88 backdrop-blur-xl border-b border-black/[0.06] px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#52525B] hover:text-[#111111] hover:bg-black/[0.05] cursor-pointer shrink-0"
            >
              <Menu className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-[14px] min-w-0"
            >
              {activeSection === 'dashboard' && (
                <span className="font-semibold text-[#111111] truncate">
                  Dashboard
                </span>
              )}
              {activeSection === 'case-studies' && (
                <span className="font-semibold text-[#111111] truncate">
                  Case Studies
                </span>
              )}
              {activeSection === 'settings' && (
                <span className="font-semibold text-[#111111] truncate">
                  Settings
                </span>
              )}
              {activeSection === 'assets' && !activeFolder && (
                <span className="font-semibold text-[#111111] truncate">
                  Assets
                </span>
              )}
              {activeSection === 'assets' && activeFolder && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFolder(null);
                      setSearchQuery('');
                      setOpenMenuId(null);
                    }}
                    className="text-[#6E6E73] hover:text-[#111111] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Assets
                  </button>
                  <ChevronRight
                    className="w-4 h-4 text-[#A1A1AA] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-[#111111] truncate">
                    {FOLDER_META[activeFolder].title}
                  </span>
                </>
              )}
            </nav>
          </div>

          <button
            type="button"
            data-testid="cms-back-to-portfolio-btn"
            onClick={() => {
              if (onBackToPortfolio) {
                onBackToPortfolio();
              } else {
                window.location.href = '/';
              }
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-black/[0.09] bg-white hover:bg-[#F5F5F7] text-[13px] font-medium text-[#111111] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to portfolio</span>
          </button>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8">
          {loadError && activeSection === 'assets' && (
            <div
              role="alert"
              className="mb-6 rounded-2xl bg-amber-50 border border-amber-200/80 px-4 py-3 text-[13px] text-amber-900"
            >
              {loadError}
            </div>
          )}

          {/* SECTION 1: WEBSITE ANALYTICS DASHBOARD */}
          {activeSection === 'dashboard' && (
            <CmsAnalyticsSection
              sessionToken={sessionToken}
              staticPreviewMode={staticPreviewMode}
            />
          )}

          {/* SECTION 1B: CASE STUDIES */}
          {activeSection === 'case-studies' && (
            <CmsCaseStudiesSection
              sessionToken={sessionToken}
              staticPreviewMode={staticPreviewMode}
              onToast={showToast}
            />
          )}

          {/* SECTION 2A: ASSETS TAB (ASSET ANALYTICS + 3 FOLDERS) */}
          {activeSection === 'assets' && !activeFolder && (
            <div data-testid="cms-section-assets-folders" className="space-y-7">
              <div>
                <h1 className="text-[26px] sm:text-[30px] font-bold tracking-[-0.032em] text-[#111111]">
                  Assets
                </h1>
                <p className="mt-1 text-[13.5px] text-[#6E6E73]">
                  Overview of portfolio media storage and editable asset folders.
                </p>
              </div>

              {/* Asset Analytics (moved here from Dashboard) */}
              <div
                data-testid="cms-assets-analytics"
                className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
              >
                <div className="rounded-[20px] bg-white border border-black/[0.07] p-5">
                  <p className="text-[12.5px] font-medium text-[#6E6E73]">
                    Total assets
                  </p>
                  <p className="mt-2 font-mono text-[26px] font-semibold tracking-[-0.03em] text-[#111111] tabular-nums">
                    {loadingAssets ? '—' : totalAssetCount}
                  </p>
                </div>
                <div className="rounded-[20px] bg-white border border-black/[0.07] p-5">
                  <p className="text-[12.5px] font-medium text-[#6E6E73]">
                    Photo Wall
                  </p>
                  <p className="mt-2 font-mono text-[26px] font-semibold tracking-[-0.03em] text-[#111111] tabular-nums">
                    {loadingAssets ? '—' : assets?.photoWall.length ?? 0}
                  </p>
                </div>
                <div className="rounded-[20px] bg-white border border-black/[0.07] p-5">
                  <p className="text-[12.5px] font-medium text-[#6E6E73]">
                    Projects
                  </p>
                  <p className="mt-2 font-mono text-[26px] font-semibold tracking-[-0.03em] text-[#111111] tabular-nums">
                    {loadingAssets ? '—' : assets?.projects.length ?? 0}
                  </p>
                </div>
                <div className="rounded-[20px] bg-white border border-black/[0.07] p-5">
                  <p className="text-[12.5px] font-medium text-[#6E6E73]">
                    Total size
                  </p>
                  <p className="mt-2 font-mono text-[26px] font-semibold tracking-[-0.03em] text-[#111111] tabular-nums">
                    {loadingAssets ? '—' : formatFileSize(assets?.totalBytes ?? 0)}
                  </p>
                </div>
              </div>

              {/* 3 Asset Folders */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {folderCards.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    data-testid={`cms-folder-${folder.id}`}
                    onClick={() => openFolder(folder.id)}
                    className="group text-left rounded-[20px] bg-white border border-black/[0.07] p-5 hover:border-black/[0.18] transition-all duration-200 cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      {/* Preview Strip */}
                      <div className="h-[112px] rounded-xl bg-[#F5F5F7] border border-black/[0.05] overflow-hidden mb-4 p-2 flex items-center justify-center gap-1.5">
                        {folder.previews.length > 0 ? (
                          folder.previews.map((src, idx) => (
                            <div
                              key={`${folder.id}-preview-${idx}`}
                              className="h-full flex-1 rounded-lg overflow-hidden bg-[#EAEAEC]"
                            >
                              <img
                                src={src}
                                alt={`${folder.title} preview ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))
                        ) : (
                          <ImageIcon
                            className="w-6 h-6 text-[#A1A1AA]"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#111111]">
                          {folder.title}
                        </h2>
                        <ChevronRight
                          className="w-4 h-4 text-[#A1A1AA] group-hover:text-[#111111] group-hover:translate-x-0.5 transition-all"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1 text-[13px] leading-[1.5] text-[#6E6E73]">
                        {folder.subtitle}
                      </p>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-black/[0.06] flex items-center gap-2 font-mono text-[12px] text-[#6E6E73] tabular-nums">
                      <span>
                        {folder.count} {folder.count === 1 ? 'item' : 'items'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{folder.formatLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatFileSize(folder.sizeBytes)}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 2B: INSIDE SELECTED ASSET FOLDER (LIST VIEW WITH FRAME DIMENSIONS) */}
          {activeSection === 'assets' && activeFolder && (
            <div data-testid={`cms-folder-view-${activeFolder}`} className="space-y-5">
              {/* Folder Header & Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFolder(null);
                      setSearchQuery('');
                      setOpenMenuId(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73] hover:text-[#111111] transition-colors mb-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>All folders</span>
                  </button>
                  <h1 className="text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#111111]">
                    {FOLDER_META[activeFolder].title}
                  </h1>
                  <p className="mt-0.5 font-mono text-[12.5px] text-[#6E6E73] tabular-nums">
                    {currentFolderItems.length}{' '}
                    {currentFolderItems.length === 1 ? 'asset' : 'assets'} ·{' '}
                    {formatFileSize(
                      currentFolderItems.reduce((sum, item) => sum + item.sizeBytes, 0),
                    )}
                  </p>
                </div>

                {/* Search Input + Photo Wall Upload Button */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                  {activeFolder === 'photo-wall' && (
                    <button
                      type="button"
                      disabled={uploadingPhotos}
                      onClick={triggerPhotoWallUploadPicker}
                      data-testid="cms-upload-photo-wall-btn"
                      className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#111111] hover:bg-[#27272A] disabled:opacity-60 text-white text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {uploadingPhotos ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{uploadingPhotos ? 'Uploading…' : 'Upload photos'}</span>
                    </button>
                  )}

                  <div className="relative w-full sm:w-[280px]">
                    <Search
                      className="w-4 h-4 text-[#8E8E93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by description, alt, or file…"
                      aria-label="Filter assets"
                      className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-white border border-black/[0.09] text-[13.5px] text-[#111111] placeholder:text-[#9A9AA0] focus:outline-none focus:border-[#111111]/40 transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Asset List Table (includes Frame Dimension column for every folder) */}
              <div className="rounded-[20px] bg-white border border-black/[0.07] overflow-visible">
                {/* Table Column Headers */}
                <div className="grid grid-cols-[44px_52px_minmax(0,1fr)_96px_88px_92px_44px] sm:grid-cols-[50px_56px_minmax(0,1fr)_112px_96px_112px_44px] items-center gap-3 px-4 sm:px-5 h-11 border-b border-black/[0.07] text-[12px] font-medium text-[#6E6E73]">
                  <span>Sl No</span>
                  <span>Photo</span>
                  <span>Description</span>
                  <span>Dimension</span>
                  <span>Format</span>
                  <span className="text-right">Size</span>
                  <span className="sr-only">Actions</span>
                </div>

                {loadingAssets ? (
                  <div className="divide-y divide-black/[0.05]">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-[44px_52px_minmax(0,1fr)_96px_88px_92px_44px] sm:grid-cols-[50px_56px_minmax(0,1fr)_112px_96px_112px_44px] items-center gap-3 px-4 sm:px-5 py-3 animate-pulse"
                      >
                        <div className="h-3.5 w-6 rounded bg-black/[0.06]" />
                        <div className="w-11 h-11 rounded-lg bg-black/[0.06]" />
                        <div className="h-3.5 w-44 rounded bg-black/[0.06]" />
                        <div className="h-3.5 w-16 rounded bg-black/[0.06]" />
                        <div className="h-3.5 w-16 rounded bg-black/[0.06]" />
                        <div className="h-3.5 w-16 ml-auto rounded bg-black/[0.06]" />
                        <div className="h-5 w-5 mx-auto rounded bg-black/[0.06]" />
                      </div>
                    ))}
                  </div>
                ) : currentFolderItems.length === 0 ? (
                  <div className="py-14 px-6 text-center">
                    <p className="text-[14.5px] font-medium text-[#111111]">
                      No assets found
                    </p>
                    <p className="mt-1 text-[13px] text-[#6E6E73]">
                      {searchQuery
                        ? 'Try clearing your filter query.'
                        : activeFolder === 'photo-wall'
                          ? 'Upload your Photo Wall images — each is automatically saved as a sub-50 KB WebP thumbnail and HD AVIF hover copy.'
                          : 'This folder does not contain any files yet.'}
                    </p>
                    {!searchQuery && activeFolder === 'photo-wall' && (
                      <button
                        type="button"
                        disabled={uploadingPhotos}
                        onClick={triggerPhotoWallUploadPicker}
                        className="mt-4 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#111111] hover:bg-[#27272A] disabled:opacity-60 text-white text-[13px] font-medium transition-colors cursor-pointer"
                      >
                        <Upload className="w-4 h-4" aria-hidden="true" />
                        <span>{uploadingPhotos ? 'Uploading…' : 'Upload photos'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-black/[0.055]">
                    {currentFolderItems.map((item, idx) => {
                      const isMenuOpen = openMenuId === item.id;
                      const isBusy = busyAssetId === item.id;
                      const openUpward =
                        currentFolderItems.length > 4 &&
                        idx >= currentFolderItems.length - 2;

                      return (
                        <div
                          key={item.id}
                          data-testid={`cms-asset-row-${idx + 1}`}
                          className="grid grid-cols-[44px_52px_minmax(0,1fr)_96px_88px_92px_44px] sm:grid-cols-[50px_56px_minmax(0,1fr)_112px_96px_112px_44px] items-center gap-3 px-4 sm:px-5 py-2.5 hover:bg-[#FAFAFB] transition-colors"
                        >
                          {/* Sl No */}
                          <span className="font-mono text-[12.5px] text-[#6E6E73] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>

                          {/* Small Photo Thumbnail */}
                          <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-[#EFEFF2] border border-black/[0.06] shrink-0">
                            <img
                              src={item.thumbUrl ?? item.url}
                              alt={item.altText || item.description}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                            {isBusy && (
                              <div className="absolute inset-0 bg-white/75 flex items-center justify-center">
                                <Loader2
                                  className="w-4 h-4 animate-spin text-[#111111]"
                                  aria-hidden="true"
                                />
                              </div>
                            )}
                          </div>

                          {/* Description Text */}
                          <div className="min-w-0 pr-2">
                            <p className="text-[14px] font-medium text-[#111111] truncate">
                              {item.description}
                            </p>
                            <p className="font-mono text-[11.5px] text-[#8E8E93] truncate">
                              {item.filename}
                            </p>
                          </div>

                          {/* Frame Dimension */}
                          <span
                            data-testid={`cms-asset-dim-${idx + 1}`}
                            className="font-mono text-[12px] text-[#52525B] tabular-nums whitespace-nowrap"
                          >
                            {formatDimensions(item.width, item.height)}
                          </span>

                          {/* Format */}
                          <span className="font-mono text-[11.5px] text-[#52525B] uppercase whitespace-nowrap">
                            {item.format}
                          </span>

                          {/* Size (shows paired WebP thumb + AVIF HD breakdown when present) */}
                          <div className="text-right tabular-nums">
                            <span className="block font-mono text-[12.5px] text-[#52525B] whitespace-nowrap">
                              {item.thumbSizeBytes !== undefined
                                ? `${formatFileSize(item.thumbSizeBytes)}`
                                : formatFileSize(item.sizeBytes)}
                            </span>
                            {item.thumbSizeBytes !== undefined && item.hoverSizeBytes !== undefined && (
                              <span className="block font-mono text-[10.5px] text-[#8E8E93] whitespace-nowrap">
                                HD {formatFileSize(item.hoverSizeBytes)}
                              </span>
                            )}
                          </div>

                          {/* Right-end Three-Dot Menu Button + Dropdown (Edit, Replace, Delete) */}
                          <div
                            className="relative flex justify-end"
                            data-cms-row-menu="true"
                          >
                            <button
                              type="button"
                              data-testid={`cms-row-menu-btn-${idx + 1}`}
                              aria-label={`Actions for ${item.description}`}
                              aria-haspopup="menu"
                              aria-expanded={isMenuOpen}
                              disabled={isBusy}
                              onClick={() =>
                                setOpenMenuId((prev) =>
                                  prev === item.id ? null : item.id,
                                )
                              }
                              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#6E6E73] hover:text-[#111111] hover:bg-black/[0.05] transition-colors cursor-pointer disabled:opacity-40"
                            >
                              <MoreVertical className="w-4 h-4" aria-hidden="true" />
                            </button>

                            {isMenuOpen && (
                              <div
                                role="menu"
                                data-testid={`cms-row-dropdown-${idx + 1}`}
                                className={[
                                  'absolute right-0 z-30 w-40 rounded-xl bg-white border border-black/[0.09] shadow-[0_14px_34px_-10px_rgba(0,0,0,0.16)] p-1.5',
                                  openUpward ? 'bottom-10' : 'top-10',
                                ].join(' ')}
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  data-testid="cms-action-edit"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setEditingItem(item);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#111111] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
                                >
                                  <Pencil
                                    className="w-3.5 h-3.5 text-[#52525B]"
                                    aria-hidden="true"
                                  />
                                  <span>Edit</span>
                                </button>

                                <button
                                  type="button"
                                  role="menuitem"
                                  data-testid="cms-action-replace"
                                  onClick={() => triggerReplaceFilePicker(item)}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#111111] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
                                >
                                  <Upload
                                    className="w-3.5 h-3.5 text-[#52525B]"
                                    aria-hidden="true"
                                  />
                                  <span>Replace</span>
                                </button>

                                <button
                                  type="button"
                                  role="menuitem"
                                  data-testid="cms-action-delete"
                                  disabled={!item.deletable}
                                  title={
                                    item.deletable
                                      ? 'Delete asset from codebase'
                                      : 'Required portfolio slot cannot be deleted'
                                  }
                                  onClick={() => {
                                    if (!item.deletable) return;
                                    setOpenMenuId(null);
                                    setConfirmDeleteItem(item);
                                  }}
                                  className={[
                                    'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors',
                                    item.deletable
                                      ? 'text-[#DC2626] hover:bg-red-50 cursor-pointer'
                                      : 'text-[#A1A1AA] cursor-not-allowed',
                                  ].join(' ')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 3: SETTINGS */}
          {activeSection === 'settings' && (
            <div data-testid="cms-section-settings" className="max-w-[680px] space-y-6">
              <div>
                <h1 className="text-[26px] sm:text-[30px] font-bold tracking-[-0.032em] text-[#111111]">
                  Settings
                </h1>
                <p className="mt-1 text-[13.5px] text-[#6E6E73]">
                  Single-admin account and asset pipeline configuration.
                </p>
              </div>

              <div className="rounded-[20px] bg-white border border-black/[0.07] divide-y divide-black/[0.06]">
                <div className="flex items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="text-[14px] font-medium text-[#111111]">
                      Admin account
                    </p>
                    <p className="text-[12.5px] text-[#6E6E73]">
                      Single-owner sign-in (new-user registration disabled)
                    </p>
                  </div>
                  <span className="font-mono text-[13px] text-[#111111]">
                    {username}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="text-[14px] font-medium text-[#111111]">
                      Asset write target
                    </p>
                    <p className="text-[12.5px] text-[#6E6E73]">
                      Where photo edits, replacements, and deletions are saved
                    </p>
                  </div>
                  <span className="font-mono text-[12.5px] text-[#52525B]">
                    {assets?.writable
                      ? 'Codebase files (public/assets)'
                      : 'Static preview session'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="text-[14px] font-medium text-[#111111]">
                      Authentication mode
                    </p>
                    <p className="text-[12.5px] text-[#6E6E73]">
                      Controlled via CMS_ENFORCE_AUTH environment variable
                    </p>
                  </div>
                  <span className="font-mono text-[12.5px] text-[#52525B]">
                    {envManaged ? 'Strict env credentials' : 'Open preview testing'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Asset Edit Modal (Preview + Frame Dimension + Description + Alt Text + Essentials + Save/Discard) */}
      <CmsAssetEditModal
        item={editingItem}
        saving={savingEdit}
        onDiscard={() => setEditingItem(null)}
        onSave={handleSaveAssetEdit}
        onTriggerReplace={triggerReplaceFilePicker}
      />

      {/* Single Confirmation Modal for Deleting a Photo from Codebase Assets */}
      {confirmDeleteItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cms-delete-dialog-title"
          data-testid="cms-delete-confirm-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-[4px]"
            onClick={() => {
              if (!deleting) setConfirmDeleteItem(null);
            }}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-[420px] rounded-[24px] bg-white border border-black/[0.08] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.22)] p-6">
            <h2
              id="cms-delete-dialog-title"
              className="text-[18px] font-semibold tracking-[-0.02em] text-[#111111]"
            >
              Delete photo from codebase?
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#6E6E73]">
              This will permanently remove the image file from your codebase assets and update the Photo Wall manifest.
            </p>

            <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#F5F5F7] border border-black/[0.06] p-3">
              <img
                src={confirmDeleteItem.thumbUrl ?? confirmDeleteItem.url}
                alt={confirmDeleteItem.altText || confirmDeleteItem.description}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-lg object-cover shrink-0 bg-[#E4E4E7]"
              />
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-[#111111] truncate">
                  {confirmDeleteItem.description}
                </p>
                <p className="font-mono text-[11.5px] text-[#6E6E73] truncate">
                  {formatDimensions(confirmDeleteItem.width, confirmDeleteItem.height)} ·{' '}
                  {formatFileSize(confirmDeleteItem.sizeBytes)}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteItem(null)}
                className="h-10 px-4 rounded-xl border border-black/[0.1] bg-white hover:bg-[#F5F5F7] text-[13.5px] font-medium text-[#111111] transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="cms-confirm-delete-btn"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[13.5px] font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                {deleting && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>{deleting ? 'Deleting…' : 'Delete asset'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Toast Feedback */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
      >
        {toast && (
          <div
            className={[
              'pointer-events-auto rounded-full px-4 py-2.5 text-[13px] font-medium shadow-[0_12px_30px_-10px_rgba(0,0,0,0.28)]',
              toast.tone === 'error'
                ? 'bg-[#DC2626] text-white'
                : 'bg-[#1D1D1F]/92 text-white backdrop-blur-md',
            ].join(' ')}
          >
            {toast.message}
          </div>
        )}
      </div>
    </div>
  );
});
