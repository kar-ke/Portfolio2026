import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import {
  FileText,
  GripVertical,
  Loader2,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import {
  buildDefaultCaseStudyRecords,
  type CmsCaseStudiesListResponse,
  type CmsCaseStudyCardUpdatePayload,
  type CmsCaseStudyContentUpdatePayload,
  type CmsCaseStudyRecord,
} from '../../types/caseStudies';
import { CmsCaseStudyCardModal } from './CmsCaseStudyCardModal';
import { CmsCaseStudyContentModal } from './CmsCaseStudyContentModal';

interface CmsCaseStudiesSectionProps {
  readonly sessionToken: string;
  readonly staticPreviewMode: boolean;
  readonly onToast: (message: string, tone?: 'neutral' | 'error') => void;
}

function formatLastUpdated(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
  return `${datePart} · ${timePart}`;
}

function reorderList<T>(list: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) {
    return [...list];
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export const CmsCaseStudiesSection = memo(function CmsCaseStudiesSection({
  sessionToken,
  staticPreviewMode,
  onToast,
}: CmsCaseStudiesSectionProps) {
  const [items, setItems] = useState<CmsCaseStudyRecord[]>([]);
  const [writable, setWritable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editingCardItem, setEditingCardItem] = useState<CmsCaseStudyRecord | null>(null);
  const [savingCard, setSavingCard] = useState(false);
  const [editingContentItem, setEditingContentItem] = useState<CmsCaseStudyRecord | null>(
    null,
  );
  const [savingContent, setSavingContent] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<CmsCaseStudyRecord | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const [armedDragId, setArmedDragId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);

  const loadCaseStudies = useCallback(async () => {
    setLoading(true);
    if (staticPreviewMode || sessionToken === 'static-preview-session') {
      setItems(buildDefaultCaseStudyRecords());
      setWritable(false);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/cms/case-studies', {
        headers: { Authorization: `Bearer ${sessionToken}` },
        cache: 'no-store',
      });
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('application/json')) {
        setItems(buildDefaultCaseStudyRecords());
        setWritable(false);
        return;
      }
      const data = (await response.json()) as CmsCaseStudiesListResponse;
      setItems([...data.items]);
      setWritable(Boolean(data.writable));
    } catch {
      setItems(buildDefaultCaseStudyRecords());
      setWritable(false);
    } finally {
      setLoading(false);
    }
  }, [sessionToken, staticPreviewMode]);

  useEffect(() => {
    void loadCaseStudies();
  }, [loadCaseStudies]);

  // Close row action dropdown on outside click
  useEffect(() => {
    if (!openMenuId) return;
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-cms-case-study-menu="true"]')) return;
      setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [openMenuId]);

  useEscapeKey(Boolean(openMenuId), () => setOpenMenuId(null));
  useEscapeKey(Boolean(confirmDeleteItem) && !deleting, () =>
    setConfirmDeleteItem(null),
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.displayName.toLowerCase().includes(q) ||
        item.company.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q),
    );
  }, [items, searchQuery]);

  const isDragDisabled = searchQuery.trim().length > 0 || reordering;

  const commitReorder = useCallback(
    async (nextItems: CmsCaseStudyRecord[], previousItems: CmsCaseStudyRecord[]) => {
      setItems(nextItems);

      if (!writable) {
        onToast('Order updated in preview session.');
        return;
      }

      setReordering(true);
      try {
        const response = await fetch('/api/cms/case-studies/reorder', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({ orderedIds: nextItems.map((entry) => entry.id) }),
        });
        const payload = (await response.json()) as {
          items?: CmsCaseStudyRecord[];
          error?: string;
        };
        if (!response.ok || !payload.items) {
          setItems(previousItems);
          onToast(payload.error || 'Could not save case study order.', 'error');
          return;
        }
        setItems(payload.items);
        onToast('Case study order updated.');
      } catch {
        setItems(previousItems);
        onToast('Network error while saving order.', 'error');
      } finally {
        setReordering(false);
      }
    },
    [onToast, sessionToken, writable],
  );

  const handleDragStart = (event: DragEvent<HTMLDivElement>, id: string) => {
    if (isDragDisabled) {
      event.preventDefault();
      return;
    }
    setDraggingId(id);
    setOpenMenuId(null);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>, targetId: string) => {
    if (isDragDisabled || !draggingId || draggingId === targetId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDragOverId(targetId);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>, targetId: string) => {
    event.preventDefault();
    const sourceId = draggingId ?? event.dataTransfer.getData('text/plain');
    setDraggingId(null);
    setDragOverId(null);

    if (!sourceId || sourceId === targetId || isDragDisabled) return;

    const fromIndex = items.findIndex((entry) => entry.id === sourceId);
    const toIndex = items.findIndex((entry) => entry.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const previous = items;
    const next = reorderList(items, fromIndex, toIndex);
    void commitReorder(next, previous);
  };

  const handleDragEnd = () => {
    setArmedDragId(null);
    setDraggingId(null);
    setDragOverId(null);
  };

  const handleGripKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (isDragDisabled) return;
    if (event.key === 'ArrowUp' && index > 0) {
      event.preventDefault();
      void commitReorder(reorderList(items, index, index - 1), items);
    } else if (event.key === 'ArrowDown' && index < items.length - 1) {
      event.preventDefault();
      void commitReorder(reorderList(items, index, index + 1), items);
    }
  };

  const handleSaveCard = useCallback(
    async (target: CmsCaseStudyRecord, payload: CmsCaseStudyCardUpdatePayload) => {
      setSavingCard(true);
      try {
        if (!writable) {
          const updatedLocal: CmsCaseStudyRecord = {
            ...target,
            displayName: payload.displayName,
            company: payload.company,
            title: payload.title,
            summary: payload.summary,
            ctaLabel: payload.ctaLabel,
            thumbnailAlt: payload.thumbnailAlt,
            thumbnailSrc: payload.thumbnailDataUrl ?? target.thumbnailSrc,
            iconSrc: payload.clearIcon
              ? undefined
              : (payload.iconDataUrl ?? target.iconSrc),
            lastUpdated: new Date().toISOString(),
          };
          setItems((prev) =>
            prev.map((entry) => (entry.id === target.id ? updatedLocal : entry)),
          );
          setEditingCardItem(null);
          onToast('Selected Work card updated in preview session.');
          return;
        }

        const response = await fetch(
          `/api/cms/case-studies/${encodeURIComponent(target.id)}/card`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionToken}`,
            },
            body: JSON.stringify(payload),
          },
        );
        const data = (await response.json()) as {
          items?: CmsCaseStudyRecord[];
          error?: string;
        };
        if (!response.ok || !data.items) {
          onToast(data.error || 'Could not update Selected Work card.', 'error');
          return;
        }
        setItems(data.items);
        setEditingCardItem(null);
        const uploadedImage = Boolean(payload.thumbnailDataUrl || payload.iconDataUrl);
        onToast(
          uploadedImage
            ? 'Selected Work card updated and images converted to AVIF.'
            : 'Selected Work card updated.',
        );
      } catch {
        onToast('Network error while saving card details.', 'error');
      } finally {
        setSavingCard(false);
      }
    },
    [onToast, sessionToken, writable],
  );

  const handleSaveContent = useCallback(
    async (target: CmsCaseStudyRecord, payload: CmsCaseStudyContentUpdatePayload) => {
      setSavingContent(true);
      try {
        if (!writable) {
          const updatedLocal: CmsCaseStudyRecord = {
            ...target,
            eyebrow: payload.eyebrow,
            subtitle: payload.subtitle,
            role: payload.role,
            timeline: payload.timeline,
            team: payload.team,
            highlightBadge: payload.highlightBadge,
            summary: payload.summary,
            deliverables: [...payload.deliverables],
            caseStudyPoints: [...payload.caseStudyPoints],
            richContent: payload.richContent ?? target.richContent,
            lastUpdated: new Date().toISOString(),
          };
          setItems((prev) =>
            prev.map((entry) => (entry.id === target.id ? updatedLocal : entry)),
          );
          setEditingContentItem(null);
          onToast('Case study content updated in preview session.');
          return;
        }

        const response = await fetch(
          `/api/cms/case-studies/${encodeURIComponent(target.id)}/content`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionToken}`,
            },
            body: JSON.stringify(payload),
          },
        );
        const data = (await response.json()) as {
          items?: CmsCaseStudyRecord[];
          error?: string;
        };
        if (!response.ok || !data.items) {
          onToast(data.error || 'Could not save case study content.', 'error');
          return;
        }
        setItems(data.items);
        setEditingContentItem(null);
        onToast('Case study content saved.');
      } catch {
        onToast('Network error while saving case study content.', 'error');
      } finally {
        setSavingContent(false);
      }
    },
    [onToast, sessionToken, writable],
  );

  const handleConfirmDelete = useCallback(async () => {
    const target = confirmDeleteItem;
    if (!target || deleting) return;

    setDeleting(true);
    try {
      if (!writable) {
        setItems((prev) => prev.filter((entry) => entry.id !== target.id));
        setConfirmDeleteItem(null);
        onToast('Case study removed in preview session.');
        return;
      }

      const response = await fetch(
        `/api/cms/case-studies/${encodeURIComponent(target.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${sessionToken}` },
        },
      );
      const data = (await response.json()) as {
        deleted?: boolean;
        items?: CmsCaseStudyRecord[];
        error?: string;
      };
      if (!response.ok || !data.deleted) {
        onToast(data.error || 'Could not delete case study.', 'error');
        return;
      }
      setItems(data.items ?? items.filter((entry) => entry.id !== target.id));
      setConfirmDeleteItem(null);
      onToast(`${target.displayName} deleted.`);
    } catch {
      onToast('Network error while deleting case study.', 'error');
    } finally {
      setDeleting(false);
    }
  }, [confirmDeleteItem, deleting, items, onToast, sessionToken, writable]);

  return (
    <div data-testid="cms-section-case-studies" className="space-y-6">
      {/* Header + Search */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-[-0.032em] text-[#111111]">
            Case Studies
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6E6E73]">
            Drag to reorder Selected Work projects, edit card copy, or update case study content.
          </p>
        </div>

        <div className="relative w-full sm:w-[270px]">
          <Search
            className="w-4 h-4 text-[#8E8E93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search case studies…"
            aria-label="Search case studies"
            className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-white border border-black/[0.09] text-[13.5px] text-[#111111] placeholder:text-[#9A9AA0] focus:outline-none focus:border-[#111111]/40 transition-colors"
          />
        </div>
      </div>

      {/* Case Studies Table */}
      <div className="rounded-[20px] bg-white border border-black/[0.07] overflow-visible">
        {/* Table Column Headers */}
        <div className="grid grid-cols-[32px_minmax(0,1fr)_116px_40px] sm:grid-cols-[40px_minmax(0,1fr)_196px_48px] items-center gap-2.5 sm:gap-3 px-3.5 sm:px-5 h-11 border-b border-black/[0.07] text-[12px] font-medium text-[#6E6E73]">
          <span className="sr-only">Reorder</span>
          <span>Project</span>
          <span>Last updated</span>
          <span className="sr-only">Edit</span>
        </div>

        {loading ? (
          <div className="divide-y divide-black/[0.05]">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="grid grid-cols-[32px_minmax(0,1fr)_116px_40px] sm:grid-cols-[40px_minmax(0,1fr)_196px_48px] items-center gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-3.5 animate-pulse"
              >
                <div className="h-4 w-4 rounded bg-black/[0.06]" />
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-10 sm:w-16 sm:h-11 rounded-lg bg-black/[0.06]" />
                  <div className="space-y-2 flex-1">
                    <div className="h-3.5 w-36 rounded bg-black/[0.06]" />
                    <div className="h-3 w-52 rounded bg-black/[0.05]" />
                  </div>
                </div>
                <div className="h-3.5 w-24 sm:w-28 rounded bg-black/[0.06]" />
                <div className="h-7 w-7 ml-auto rounded-lg bg-black/[0.06]" />
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-[14.5px] font-medium text-[#111111]">
              No case studies found
            </p>
            <p className="mt-1 text-[13px] text-[#6E6E73]">
              {searchQuery
                ? 'Try clearing your search filter.'
                : 'All case studies have been removed.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-black/[0.055]">
            {filteredItems.map((item, idx) => {
              const isMenuOpen = openMenuId === item.id;
              const isDragging = draggingId === item.id;
              const isDragOver = dragOverId === item.id && draggingId !== item.id;
              const openUpward =
                filteredItems.length > 2 && idx >= filteredItems.length - 1;

              return (
                <div
                  key={item.id}
                  data-testid={`cms-case-study-row-${item.id}`}
                  draggable={!isDragDisabled && armedDragId === item.id}
                  onDragStart={(e) => handleDragStart(e, item.id)}
                  onDragOver={(e) => handleDragOver(e, item.id)}
                  onDragLeave={() => {
                    if (dragOverId === item.id) setDragOverId(null);
                  }}
                  onDrop={(e) => handleDrop(e, item.id)}
                  onDragEnd={handleDragEnd}
                  className={[
                    'grid grid-cols-[32px_minmax(0,1fr)_116px_40px] sm:grid-cols-[40px_minmax(0,1fr)_196px_48px] items-center gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-3 transition-colors',
                    isDragging ? 'opacity-45 bg-[#FAFAFB]' : 'hover:bg-[#FAFAFB]',
                    isDragOver ? 'border-t-2 border-t-[#111111]' : '',
                  ].join(' ')}
                >
                  {/* Column 1: Drag Pull Icon */}
                  <button
                    type="button"
                    disabled={isDragDisabled}
                    onMouseDown={() => {
                      if (!isDragDisabled) setArmedDragId(item.id);
                    }}
                    onMouseUp={() => setArmedDragId(null)}
                    onKeyDown={(e) => handleGripKeyDown(e, idx)}
                    aria-label={`Reorder ${item.displayName}. Drag or use Up/Down arrow keys.`}
                    title={
                      isDragDisabled
                        ? 'Clear search to reorder'
                        : 'Drag to reorder (or press Up/Down arrows)'
                    }
                    data-testid={`cms-case-study-drag-${item.id}`}
                    className={[
                      'inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#9A9AA0] transition-colors',
                      isDragDisabled
                        ? 'opacity-35 cursor-not-allowed'
                        : 'hover:text-[#111111] hover:bg-black/[0.05] cursor-grab active:cursor-grabbing',
                    ].join(' ')}
                  >
                    <GripVertical className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {/* Column 2: Small Project Thumbnail + Project Identity */}
                  <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 pr-1 sm:pr-2">
                    <div className="w-14 h-10 sm:w-16 sm:h-11 rounded-lg overflow-hidden bg-[#EFEFF2] border border-black/[0.06] shrink-0">
                      <img
                        src={item.thumbnailSrc}
                        alt={item.thumbnailAlt}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        draggable={false}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        {item.iconSrc && (
                          <img
                            src={item.iconSrc}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded-[4px] object-cover shrink-0"
                          />
                        )}
                        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#6E6E73] truncate">
                          {item.company}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[13.5px] sm:text-[14px] font-medium text-[#111111] truncate">
                        {item.title}
                      </p>
                    </div>
                  </div>

                  {/* Column 3: Last Updated */}
                  <span
                    data-testid={`cms-case-study-updated-${item.id}`}
                    className="font-mono text-[11.5px] sm:text-[12px] text-[#52525B] tabular-nums truncate"
                  >
                    {formatLastUpdated(item.lastUpdated)}
                  </span>

                  {/* Column 4: Edit Icon on Right End -> Dropdown (Edit, Content, Delete) */}
                  <div
                    className="relative flex justify-end"
                    data-cms-case-study-menu="true"
                  >
                    <button
                      type="button"
                      data-testid={`cms-case-study-edit-btn-${item.id}`}
                      aria-label={`Edit options for ${item.displayName}`}
                      aria-haspopup="menu"
                      aria-expanded={isMenuOpen}
                      onClick={() =>
                        setOpenMenuId((prev) => (prev === item.id ? null : item.id))
                      }
                      className={[
                        'inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors cursor-pointer',
                        isMenuOpen
                          ? 'bg-black/[0.07] text-[#111111]'
                          : 'text-[#6E6E73] hover:text-[#111111] hover:bg-black/[0.05]',
                      ].join(' ')}
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>

                    {isMenuOpen && (
                      <div
                        role="menu"
                        data-testid={`cms-case-study-dropdown-${item.id}`}
                        className={[
                          'absolute right-0 z-30 w-44 rounded-xl bg-white border border-black/[0.09] shadow-[0_14px_34px_-10px_rgba(0,0,0,0.16)] p-1.5',
                          openUpward ? 'bottom-10' : 'top-10',
                        ].join(' ')}
                      >
                        <button
                          type="button"
                          role="menuitem"
                          data-testid={`cms-case-study-action-edit-${item.id}`}
                          onClick={() => {
                            setOpenMenuId(null);
                            setEditingCardItem(item);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#111111] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[#52525B]" aria-hidden="true" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          data-testid={`cms-case-study-action-content-${item.id}`}
                          onClick={() => {
                            setOpenMenuId(null);
                            setEditingContentItem(item);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#111111] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
                        >
                          <FileText
                            className="w-3.5 h-3.5 text-[#52525B]"
                            aria-hidden="true"
                          />
                          <span>Content</span>
                        </button>

                        <div className="my-1 h-px bg-black/[0.06]" role="separator" />

                        <button
                          type="button"
                          role="menuitem"
                          data-testid={`cms-case-study-action-delete-${item.id}`}
                          onClick={() => {
                            setOpenMenuId(null);
                            setConfirmDeleteItem(item);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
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

      {/* Modal 1: Edit Selected Work Main Card Contents */}
      <CmsCaseStudyCardModal
        item={editingCardItem}
        saving={savingCard}
        onDiscard={() => setEditingCardItem(null)}
        onSave={handleSaveCard}
      />

      {/* Modal 2: Edit Case Study Page Content */}
      <CmsCaseStudyContentModal
        item={editingContentItem}
        saving={savingContent}
        onDiscard={() => setEditingContentItem(null)}
        onSave={handleSaveContent}
      />

      {/* Confirmation Modal: Delete Case Study */}
      {confirmDeleteItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cms-delete-case-study-title"
          data-testid="cms-delete-case-study-modal"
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
              id="cms-delete-case-study-title"
              className="text-[18px] font-semibold tracking-[-0.02em] text-[#111111]"
            >
              Delete case study?
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#6E6E73]">
              This will remove <strong className="font-semibold text-[#111111]">{confirmDeleteItem.displayName}</strong> from your Selected Work showcase and CMS list.
            </p>

            <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#F5F5F7] border border-black/[0.06] p-3">
              <img
                src={confirmDeleteItem.thumbnailSrc}
                alt={confirmDeleteItem.thumbnailAlt}
                referrerPolicy="no-referrer"
                className="w-16 h-11 rounded-lg object-cover shrink-0 bg-[#E4E4E7]"
              />
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#6E6E73] truncate">
                  {confirmDeleteItem.company}
                </p>
                <p className="text-[13.5px] font-medium text-[#111111] truncate">
                  {confirmDeleteItem.title}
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
                data-testid="cms-confirm-delete-case-study-btn"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[13.5px] font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                {deleting && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>{deleting ? 'Deleting…' : 'Delete case study'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
