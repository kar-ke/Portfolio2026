import { memo, useEffect, useState, type FormEvent } from 'react';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import type {
  CmsCaseStudyContentUpdatePayload,
  CmsCaseStudyRecord,
  RichCaseStudyContent,
} from '../../types/caseStudies';

interface CmsCaseStudyContentModalProps {
  readonly item: CmsCaseStudyRecord | null;
  readonly saving: boolean;
  readonly onDiscard: () => void;
  readonly onSave: (
    item: CmsCaseStudyRecord,
    payload: CmsCaseStudyContentUpdatePayload,
  ) => Promise<void> | void;
}

type RichTabId =
  | 'overview'
  | 'research'
  | 'solution'
  | 'ui-design'
  | 'validation';

const RICH_TABS: readonly { readonly id: RichTabId; readonly label: string }[] = [
  { id: 'overview', label: 'Header & Summary' },
  { id: 'research', label: 'Problem & Research' },
  { id: 'solution', label: 'Solution & Process' },
  { id: 'ui-design', label: 'UI Design' },
  { id: 'validation', label: 'Validation & Next' },
];

function joinLines(items: readonly string[]): string {
  return items.join('\n');
}

function splitLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function cloneRichContent(rich: RichCaseStudyContent): RichCaseStudyContent {
  return {
    pageTitle: rich.pageTitle,
    metadata: rich.metadata.map((m) => ({ ...m })),
    summary: rich.summary.map((s) => ({ ...s })),
    problemStatement: {
      paragraphs: [...rich.problemStatement.paragraphs],
      hmw: rich.problemStatement.hmw,
    },
    userResearch: {
      introParagraphs: [...rich.userResearch.introParagraphs],
      goals: [...rich.userResearch.goals],
      qualitative: [...rich.userResearch.qualitative],
      quantitative: [...rich.userResearch.quantitative],
      surveyInsightsIntro: rich.userResearch.surveyInsightsIntro,
      surveyInsights: [...rich.userResearch.surveyInsights],
      competitorIntro: rich.userResearch.competitorIntro,
      competitors: rich.userResearch.competitors.map((c) => ({ ...c })),
      competitorGap: rich.userResearch.competitorGap,
      takeaways: [...rich.userResearch.takeaways],
    },
    uxSolution: {
      paragraphs: [...rich.uxSolution.paragraphs],
      pillars: [...rich.uxSolution.pillars],
    },
    ideation: { ...rich.ideation },
    wireframes: { ...rich.wireframes },
    uiDesign: {
      intro: rich.uiDesign.intro,
      flows: rich.uiDesign.flows.map((f) => ({ ...f })),
      decisions: rich.uiDesign.decisions.map((d) => ({
        number: d.number,
        title: d.title,
        placeholderLabel: d.placeholderLabel,
        details: d.details.map((det) => ({ ...det })),
      })),
    },
    validation: {
      intro: rich.validation.intro,
      metrics: [...rich.validation.metrics],
      nextStep: rich.validation.nextStep,
    },
    whatsNext: [...rich.whatsNext],
    closingCta: { ...rich.closingCta },
  };
}

export const CmsCaseStudyContentModal = memo(function CmsCaseStudyContentModal({
  item,
  saving,
  onDiscard,
  onSave,
}: CmsCaseStudyContentModalProps) {
  const [eyebrow, setEyebrow] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [role, setRole] = useState('');
  const [timeline, setTimeline] = useState('');
  const [team, setTeam] = useState('');
  const [highlightBadge, setHighlightBadge] = useState('');
  const [summary, setSummary] = useState('');
  const [deliverablesText, setDeliverablesText] = useState('');
  const [points, setPoints] = useState<string[]>([]);
  const [richDraft, setRichDraft] = useState<RichCaseStudyContent | null>(null);
  const [activeRichTab, setActiveRichTab] = useState<RichTabId>('overview');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setEyebrow(item.eyebrow);
    setSubtitle(item.subtitle);
    setRole(item.role);
    setTimeline(item.timeline);
    setTeam(item.team);
    setHighlightBadge(item.highlightBadge);
    setSummary(item.summary);
    setDeliverablesText(item.deliverables.join(', '));
    setPoints([...item.caseStudyPoints]);
    setRichDraft(item.richContent ? cloneRichContent(item.richContent) : null);
    setActiveRichTab('overview');
    setFormError(null);
  }, [item]);

  useEscapeKey(Boolean(item) && !saving, onDiscard);

  if (!item) return null;

  const isRich = Boolean(richDraft);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanEyebrow = eyebrow.trim();
    const cleanSubtitle = subtitle.trim();
    const cleanRole = role.trim();
    const cleanTimeline = timeline.trim();
    const cleanTeam = team.trim();
    const cleanHighlight = highlightBadge.trim();
    const cleanSummary = summary.trim();
    const cleanDeliverables = deliverablesText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const cleanPoints = points.map((p) => p.trim()).filter((p) => p.length > 0);

    if (
      !cleanEyebrow ||
      !cleanSubtitle ||
      !cleanRole ||
      !cleanTimeline ||
      !cleanTeam ||
      !cleanHighlight ||
      !cleanSummary
    ) {
      setFormError('Please fill in all header and metadata fields.');
      return;
    }

    if (!isRich && (cleanDeliverables.length === 0 || cleanPoints.length === 0)) {
      setFormError('Add at least one deliverable and one key contribution.');
      return;
    }

    if (richDraft && !richDraft.pageTitle.trim()) {
      setFormError('Page title is required.');
      return;
    }

    setFormError(null);
    void onSave(item, {
      eyebrow: cleanEyebrow,
      subtitle: cleanSubtitle,
      role: cleanRole,
      timeline: cleanTimeline,
      team: cleanTeam,
      highlightBadge: cleanHighlight,
      summary: cleanSummary,
      deliverables: cleanDeliverables.length > 0 ? cleanDeliverables : [...item.deliverables],
      caseStudyPoints: cleanPoints.length > 0 ? cleanPoints : [...item.caseStudyPoints],
      ...(richDraft ? { richContent: richDraft } : {}),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cms-content-edit-title"
      data-testid="cms-case-study-content-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      <div
        className="fixed inset-0 bg-black/32 backdrop-blur-[4px]"
        onClick={() => {
          if (!saving) onDiscard();
        }}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[900px] max-h-[90vh] flex flex-col rounded-[24px] bg-white border border-black/[0.08] shadow-[0_28px_70px_-18px_rgba(0,0,0,0.26)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-black/[0.06] shrink-0">
          <div className="min-w-0">
            <h2
              id="cms-content-edit-title"
              className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]"
            >
              Edit case study content — {item.displayName}
            </h2>
            <p className="text-[12.5px] text-[#6E6E73] truncate">
              Changes apply directly to the full case study page.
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

        {/* Section Tabs for Rich Case Studies */}
        {isRich && (
          <div className="px-6 py-2.5 border-b border-black/[0.06] bg-[#FAFAFB] flex items-center gap-1.5 overflow-x-auto shrink-0">
            {RICH_TABS.map((tab) => {
              const active = activeRichTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveRichTab(tab.id)}
                  className={[
                    'h-8 px-3 rounded-lg text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer',
                    active
                      ? 'bg-[#111111] text-white'
                      : 'text-[#52525B] hover:text-[#111111] hover:bg-black/[0.05]',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Content Editor */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200/80 px-3.5 py-2.5 text-[13px] text-[#B91C1C]"
            >
              {formError}
            </div>
          )}

          {/* STANDARD CASE STUDY EDITOR */}
          {!richDraft && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="cms-content-eyebrow"
                    className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                  >
                    Page eyebrow
                  </label>
                  <input
                    id="cms-content-eyebrow"
                    type="text"
                    maxLength={120}
                    value={eyebrow}
                    onChange={(e) => setEyebrow(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] font-mono text-[12.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cms-content-outcome"
                    className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                  >
                    Outcome / Highlight
                  </label>
                  <input
                    id="cms-content-outcome"
                    type="text"
                    maxLength={160}
                    value={highlightBadge}
                    onChange={(e) => setHighlightBadge(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cms-content-subtitle"
                  className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                >
                  Page subtitle
                </label>
                <textarea
                  id="cms-content-subtitle"
                  rows={2}
                  maxLength={400}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] leading-[1.55] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label
                    htmlFor="cms-content-role"
                    className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                  >
                    Role
                  </label>
                  <input
                    id="cms-content-role"
                    type="text"
                    maxLength={120}
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cms-content-timeline"
                    className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                  >
                    Timeline
                  </label>
                  <input
                    id="cms-content-timeline"
                    type="text"
                    maxLength={80}
                    value={timeline}
                    onChange={(e) => setTimeline(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cms-content-team"
                    className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                  >
                    Team
                  </label>
                  <input
                    id="cms-content-team"
                    type="text"
                    maxLength={140}
                    value={team}
                    onChange={(e) => setTeam(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cms-content-overview"
                  className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                >
                  Overview paragraph
                </label>
                <textarea
                  id="cms-content-overview"
                  rows={4}
                  maxLength={1000}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div>
                <label
                  htmlFor="cms-content-deliverables"
                  className="block text-[12.5px] font-medium text-[#52525B] mb-1.5"
                >
                  Deliverables (comma separated)
                </label>
                <input
                  id="cms-content-deliverables"
                  type="text"
                  value={deliverablesText}
                  onChange={(e) => setDeliverablesText(e.target.value)}
                  placeholder="B2B Dashboard, White-Label Apps, Brand Redesign"
                  className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[12.5px] font-medium text-[#52525B]">
                    Key Contributions
                  </span>
                  <button
                    type="button"
                    disabled={points.length >= 10}
                    onClick={() => setPoints((prev) => [...prev, ''])}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#111111] hover:opacity-70 transition-opacity cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add point</span>
                  </button>
                </div>
                <div className="space-y-2.5">
                  {points.map((point, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="mt-2.5 font-mono text-[11.5px] text-[#8E8E93] w-6 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <textarea
                        rows={2}
                        maxLength={600}
                        value={point}
                        onChange={(e) =>
                          setPoints((prev) =>
                            prev.map((val, i) => (i === idx ? e.target.value : val)),
                          )
                        }
                        className="flex-1 px-3 py-2 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.55] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                      />
                      <button
                        type="button"
                        disabled={points.length <= 1}
                        aria-label={`Remove point ${idx + 1}`}
                        onClick={() =>
                          setPoints((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="mt-1 inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#8E8E93] hover:text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* RICH CASE STUDY EDITOR (Aislemate) */}
          {richDraft && activeRichTab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                    Page eyebrow
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={eyebrow}
                    onChange={(e) => setEyebrow(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] font-mono text-[12.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                    Page title
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={richDraft.pageTitle}
                    onChange={(e) =>
                      setRichDraft((prev) =>
                        prev ? { ...prev, pageTitle: e.target.value } : prev,
                      )
                    }
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  Page subtitle
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] leading-[1.55] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div className="space-y-3">
                <p className="text-[12.5px] font-semibold text-[#111111]">
                  Header metadata grid
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {richDraft.metadata.map((meta, idx) => (
                    <div
                      key={`${meta.label}-${idx}`}
                      className="rounded-xl bg-[#FAFAFB] border border-black/[0.06] p-3 space-y-2"
                    >
                      <input
                        type="text"
                        value={meta.label}
                        onChange={(e) =>
                          setRichDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  metadata: prev.metadata.map((m, i) =>
                                    i === idx ? { ...m, label: e.target.value } : m,
                                  ),
                                }
                              : prev,
                          )
                        }
                        className="w-full h-8 px-2.5 rounded-lg bg-white border border-black/[0.08] font-mono text-[11.5px] uppercase text-[#52525B] focus:outline-none focus:border-[#111111]/45"
                      />
                      <input
                        type="text"
                        value={meta.value}
                        onChange={(e) =>
                          setRichDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  metadata: prev.metadata.map((m, i) =>
                                    i === idx ? { ...m, value: e.target.value } : m,
                                  ),
                                }
                              : prev,
                          )
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white border border-black/[0.08] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-[12.5px] font-semibold text-[#111111]">
                  Summary cards (Problem / Solution / Scope)
                </p>
                <div className="space-y-3">
                  {richDraft.summary.map((entry, idx) => (
                    <div
                      key={`${entry.label}-${idx}`}
                      className="rounded-xl bg-[#FAFAFB] border border-black/[0.06] p-3.5 space-y-2"
                    >
                      <input
                        type="text"
                        value={entry.label}
                        onChange={(e) =>
                          setRichDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  summary: prev.summary.map((s, i) =>
                                    i === idx ? { ...s, label: e.target.value } : s,
                                  ),
                                }
                              : prev,
                          )
                        }
                        className="w-40 h-8 px-2.5 rounded-lg bg-white border border-black/[0.08] font-mono text-[11.5px] uppercase text-[#52525B] focus:outline-none focus:border-[#111111]/45"
                      />
                      <textarea
                        rows={2}
                        value={entry.value}
                        onChange={(e) =>
                          setRichDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  summary: prev.summary.map((s, i) =>
                                    i === idx ? { ...s, value: e.target.value } : s,
                                  ),
                                }
                              : prev,
                          )
                        }
                        className="w-full px-3 py-2 rounded-lg bg-white border border-black/[0.08] text-[13px] leading-[1.55] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {richDraft && activeRichTab === 'research' && (
            <div className="space-y-5">
              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  Problem statement paragraphs (one paragraph per line)
                </label>
                <textarea
                  rows={5}
                  value={joinLines(richDraft.problemStatement.paragraphs)}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            problemStatement: {
                              ...prev.problemStatement,
                              paragraphs: splitLines(e.target.value),
                            },
                          }
                        : prev,
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  How Might We (HMW) callout
                </label>
                <input
                  type="text"
                  value={richDraft.problemStatement.hmw}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            problemStatement: {
                              ...prev.problemStatement,
                              hmw: e.target.value,
                            },
                          }
                        : prev,
                    )
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  User research intro paragraphs (one per line)
                </label>
                <textarea
                  rows={4}
                  value={joinLines(richDraft.userResearch.introParagraphs)}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            userResearch: {
                              ...prev.userResearch,
                              introParagraphs: splitLines(e.target.value),
                            },
                          }
                        : prev,
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                    Research goals (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={joinLines(richDraft.userResearch.goals)}
                    onChange={(e) =>
                      setRichDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              userResearch: {
                                ...prev.userResearch,
                                goals: splitLines(e.target.value),
                              },
                            }
                          : prev,
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                    Survey insights (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={joinLines(richDraft.userResearch.surveyInsights)}
                    onChange={(e) =>
                      setRichDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              userResearch: {
                                ...prev.userResearch,
                                surveyInsights: splitLines(e.target.value),
                              },
                            }
                          : prev,
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                    Qualitative research (one paragraph per line)
                  </label>
                  <textarea
                    rows={4}
                    value={joinLines(richDraft.userResearch.qualitative)}
                    onChange={(e) =>
                      setRichDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              userResearch: {
                                ...prev.userResearch,
                                qualitative: splitLines(e.target.value),
                              },
                            }
                          : prev,
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                    Quantitative research (one paragraph per line)
                  </label>
                  <textarea
                    rows={4}
                    value={joinLines(richDraft.userResearch.quantitative)}
                    onChange={(e) =>
                      setRichDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              userResearch: {
                                ...prev.userResearch,
                                quantitative: splitLines(e.target.value),
                              },
                            }
                          : prev,
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  Competitor gap takeaway
                </label>
                <input
                  type="text"
                  value={richDraft.userResearch.competitorGap}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            userResearch: {
                              ...prev.userResearch,
                              competitorGap: e.target.value,
                            },
                          }
                        : prev,
                    )
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  User research takeaways (one per line)
                </label>
                <textarea
                  rows={5}
                  value={joinLines(richDraft.userResearch.takeaways)}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            userResearch: {
                              ...prev.userResearch,
                              takeaways: splitLines(e.target.value),
                            },
                          }
                        : prev,
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>
            </div>
          )}

          {richDraft && activeRichTab === 'solution' && (
            <div className="space-y-5">
              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  UX solution paragraphs (one per line)
                </label>
                <textarea
                  rows={4}
                  value={joinLines(richDraft.uxSolution.paragraphs)}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            uxSolution: {
                              ...prev.uxSolution,
                              paragraphs: splitLines(e.target.value),
                            },
                          }
                        : prev,
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  UX solution key pillars (one per line)
                </label>
                <textarea
                  rows={4}
                  value={joinLines(richDraft.uxSolution.pillars)}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            uxSolution: {
                              ...prev.uxSolution,
                              pillars: splitLines(e.target.value),
                            },
                          }
                        : prev,
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 pt-2 border-t border-black/[0.06]">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                    Ideation subheading
                  </label>
                  <input
                    type="text"
                    value={richDraft.ideation.subheading}
                    onChange={(e) =>
                      setRichDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              ideation: { ...prev.ideation, subheading: e.target.value },
                            }
                          : prev,
                      )
                    }
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                    Ideation narrative
                  </label>
                  <textarea
                    rows={3}
                    value={richDraft.ideation.body}
                    onChange={(e) =>
                      setRichDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              ideation: { ...prev.ideation, body: e.target.value },
                            }
                          : prev,
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-black/[0.06]">
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  Wireframes narrative
                </label>
                <textarea
                  rows={3}
                  value={richDraft.wireframes.body}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? { ...prev, wireframes: { body: e.target.value } }
                        : prev,
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>
            </div>
          )}

          {richDraft && activeRichTab === 'ui-design' && (
            <div className="space-y-5">
              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  UI Design intro
                </label>
                <textarea
                  rows={2}
                  value={richDraft.uiDesign.intro}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? { ...prev, uiDesign: { ...prev.uiDesign, intro: e.target.value } }
                        : prev,
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111] focus:outline-none focus:border-[#111111]/45"
                />
              </div>

              <div className="space-y-2.5">
                <p className="text-[12.5px] font-semibold text-[#111111]">Core flows</p>
                {richDraft.uiDesign.flows.map((flow, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-2.5"
                  >
                    <input
                      type="text"
                      value={flow.label}
                      onChange={(e) =>
                        setRichDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                uiDesign: {
                                  ...prev.uiDesign,
                                  flows: prev.uiDesign.flows.map((f, i) =>
                                    i === idx ? { ...f, label: e.target.value } : f,
                                  ),
                                },
                              }
                            : prev,
                        )
                      }
                      className="h-9 px-3 rounded-xl bg-white border border-black/[0.1] text-[13px] font-medium text-[#111111]"
                    />
                    <input
                      type="text"
                      value={flow.value}
                      onChange={(e) =>
                        setRichDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                uiDesign: {
                                  ...prev.uiDesign,
                                  flows: prev.uiDesign.flows.map((f, i) =>
                                    i === idx ? { ...f, value: e.target.value } : f,
                                  ),
                                },
                              }
                            : prev,
                        )
                      }
                      className="h-9 px-3 rounded-xl bg-white border border-black/[0.1] text-[13px] text-[#111111]"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-4 pt-2 border-t border-black/[0.06]">
                <p className="text-[12.5px] font-semibold text-[#111111]">
                  Design decisions
                </p>
                {richDraft.uiDesign.decisions.map((decision, dIdx) => (
                  <div
                    key={decision.number}
                    className="rounded-2xl bg-[#FAFAFB] border border-black/[0.07] p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-[11.5px] font-semibold text-[#6E6E73]">
                        #{decision.number}
                      </span>
                      <input
                        type="text"
                        value={decision.title}
                        onChange={(e) =>
                          setRichDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  uiDesign: {
                                    ...prev.uiDesign,
                                    decisions: prev.uiDesign.decisions.map((d, i) =>
                                      i === dIdx ? { ...d, title: e.target.value } : d,
                                    ),
                                  },
                                }
                              : prev,
                          )
                        }
                        className="flex-1 h-9 px-3 rounded-lg bg-white border border-black/[0.09] text-[13px] font-medium text-[#111111]"
                      />
                    </div>
                    <div className="space-y-2">
                      {decision.details.map((det, detIdx) => (
                        <div
                          key={`${det.label}-${detIdx}`}
                          className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-2 items-start"
                        >
                          <span className="pt-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[#6E6E73]">
                            {det.label}
                          </span>
                          <textarea
                            rows={2}
                            value={det.text}
                            onChange={(e) =>
                              setRichDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      uiDesign: {
                                        ...prev.uiDesign,
                                        decisions: prev.uiDesign.decisions.map((d, i) =>
                                          i === dIdx
                                            ? {
                                                ...d,
                                                details: d.details.map((itemDet, j) =>
                                                  j === detIdx
                                                    ? { ...itemDet, text: e.target.value }
                                                    : itemDet,
                                                ),
                                              }
                                            : d,
                                        ),
                                      },
                                    }
                                  : prev,
                              )
                            }
                            className="w-full px-3 py-1.5 rounded-lg bg-white border border-black/[0.09] text-[12.5px] leading-[1.55] text-[#111111]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {richDraft && activeRichTab === 'validation' && (
            <div className="space-y-5">
              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  Validation intro
                </label>
                <textarea
                  rows={2}
                  value={richDraft.validation.intro}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            validation: { ...prev.validation, intro: e.target.value },
                          }
                        : prev,
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  Success metrics (one per line)
                </label>
                <textarea
                  rows={4}
                  value={joinLines(richDraft.validation.metrics)}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            validation: {
                              ...prev.validation,
                              metrics: splitLines(e.target.value),
                            },
                          }
                        : prev,
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  Next step line
                </label>
                <input
                  type="text"
                  value={richDraft.validation.nextStep}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            validation: { ...prev.validation, nextStep: e.target.value },
                          }
                        : prev,
                    )
                  }
                  className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                  What&apos;s next items (one per line)
                </label>
                <textarea
                  rows={4}
                  value={joinLines(richDraft.whatsNext)}
                  onChange={(e) =>
                    setRichDraft((prev) =>
                      prev ? { ...prev, whatsNext: splitLines(e.target.value) } : prev,
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/[0.1] text-[13px] leading-[1.6] text-[#111111]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-black/[0.06]">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                    Closing CTA heading
                  </label>
                  <input
                    type="text"
                    value={richDraft.closingCta.heading}
                    onChange={(e) =>
                      setRichDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              closingCta: { ...prev.closingCta, heading: e.target.value },
                            }
                          : prev,
                      )
                    }
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#52525B] mb-1.5">
                    Closing CTA body
                  </label>
                  <input
                    type="text"
                    value={richDraft.closingCta.body}
                    onChange={(e) =>
                      setRichDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              closingCta: { ...prev.closingCta, body: e.target.value },
                            }
                          : prev,
                      )
                    }
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-black/[0.1] text-[13.5px] text-[#111111]"
                  />
                </div>
              </div>
            </div>
          )}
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
            data-testid="cms-content-save-btn"
            className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#111111] hover:bg-[#27272A] text-white text-[13.5px] font-medium transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            <span>{saving ? 'Saving…' : 'Save content'}</span>
          </button>
        </div>
      </form>
    </div>
  );
});
