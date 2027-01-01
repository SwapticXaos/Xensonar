/* Pure library ordering, gesture sample-request building, status formatting,
 * and carrier-editor intent parsing for the Material Forge Hearing Workbench
 * (src/forge/ui/02c_hearing_workbench_dialog.js).
 * Zero DOM, zero WebAudio, zero Canvas2D, zero `any`. */

export type LibrarySortMode = 'manual' | 'name-asc' | 'created-desc' | 'updated-desc';
export type LibraryReorderOperation = 'swap' | 'insert-before' | 'insert-after';
export type CarrierEditorIntentReason = 'missing-pink-plan' | 'edit-audio-paint-entry';
export type CarrierEditorFocusTarget = 'library' | 'melodic-pink-send';

export interface NormalizedSelectionRange {
  readonly start: number;
  readonly end: number;
}

export interface HearingProjectRef {
  readonly id: string;
  readonly name: string;
}

export interface HearingLibraryEntryLike {
  readonly id: string;
  readonly name: string;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface GestureSampleRequestInput<
  TGestureStrip,
  TRawSelection,
  TNormalized extends NormalizedSelectionRange,
  TSpectralSelection
> {
  readonly selectedProject: HearingProjectRef | null | undefined;
  readonly gestureStrip: TGestureStrip | null | undefined;
  readonly gestureSelection: TRawSelection;
  readonly normalizeSelection: (selection: TRawSelection) => TNormalized;
  readonly createSpectralSelection: (
    strip: TGestureStrip,
    selection: TRawSelection
  ) => TSpectralSelection;
}

export interface GestureSampleRequest<
  TNormalized extends NormalizedSelectionRange,
  TSpectralSelection
> {
  projectId: string;
  projectName: string;
  spectralSelection: TSpectralSelection;
  normalizedSelection: TNormalized;
  startLabel: string;
  endLabel: string;
  sampleName: string;
}

export interface SavedSampleSummary {
  readonly dbVerified: boolean;
  readonly renderMachineLabel: string;
  readonly sampleName: string;
  readonly durationSec: number;
}

export interface ReorderManualLibraryParams {
  readonly entries: readonly { readonly id: string }[];
  readonly manualOrder: readonly string[];
  readonly dragId: string | null | undefined;
  readonly targetId: string;
  readonly operation: LibraryReorderOperation | string;
}

export interface LibrarySavedState {
  selectedProjectId: string;
  projectName: string;
  libraryMessage: string;
}

export interface LibraryDeletedState {
  selectedProjectId: null;
  deletedName: string;
  libraryMessage: string;
}

export interface LibrarySelectedState {
  selectedProjectId: string;
  projectName: string;
  auditionValueSource: 'stored-entry';
  auditionError: null;
  libraryMessage: string;
}

export interface LibraryLoadedState {
  selectedProjectId: string;
  projectName: string;
  libraryMessage: string;
}

export interface CarrierEditorIntent {
  token: string;
  createdAt: number;
  reason: CarrierEditorIntentReason;
  materialEntryId: string | undefined;
  materialName: string | undefined;
  carrierProjectId: string | undefined;
  carrierProjectName: string | undefined;
  machineId: string | undefined;
  prism: string | undefined;
  focusTarget: CarrierEditorFocusTarget;
}

/** Format a [0..1] selection boundary ratio as a zero-padded 2-digit percentage label. */
export function formatSelectionPct(ratio: number): string {
  return Math.round(ratio * 100)
    .toString()
    .padStart(2, '0');
}

/** Build a gesture sample export request from the current project and normalized selection. */
export function buildGestureSampleRequest<
  TGestureStrip,
  TRawSelection,
  TNormalized extends NormalizedSelectionRange,
  TSpectralSelection
>(
  input: GestureSampleRequestInput<TGestureStrip, TRawSelection, TNormalized, TSpectralSelection>
): GestureSampleRequest<TNormalized, TSpectralSelection> | null {
  if (!input.selectedProject || !input.gestureStrip) return null;
  const normalizedSelection = input.normalizeSelection(input.gestureSelection);
  const startLabel = formatSelectionPct(normalizedSelection.start);
  const endLabel = formatSelectionPct(normalizedSelection.end);
  return {
    projectId: input.selectedProject.id,
    projectName: input.selectedProject.name,
    spectralSelection: input.createSpectralSelection(input.gestureStrip, input.gestureSelection),
    normalizedSelection,
    startLabel,
    endLabel,
    sampleName: `${input.selectedProject.name} ${startLabel}-${endLabel}.wav`
  };
}

/** Format the confirmation banner after saving a rendered gesture sample. */
export function formatSampleSavedMessage(info: SavedSampleSummary): string {
  const verifiedLabel = info.dbVerified ? 'DB confirmed' : 'DB unconfirmed';
  return `Sample saved · ${info.renderMachineLabel} · ${info.sampleName} · ${verifiedLabel} · ${info.durationSec.toFixed(2)}s`;
}

/** Format an unknown error thrown while saving a sample. */
export function formatSampleSaveError(err: unknown): string {
  return err instanceof Error ? err.message : 'Could not save sample';
}

/** Sort hearing library entries by manual order, German name order, createdAt, or updatedAt. */
export function sortLibraryEntries<T extends HearingLibraryEntryLike>(
  entries: readonly T[],
  sortMode: LibrarySortMode | string,
  manualOrder: readonly string[]
): T[] {
  const copy = [...entries];
  switch (sortMode) {
    case 'manual': {
      const rank = new Map<string, number>(manualOrder.map((id, idx) => [id, idx]));
      copy.sort((a, b) => {
        const ra = rank.get(a.id);
        const rb = rank.get(b.id);
        if (ra !== undefined && rb !== undefined) return ra - rb;
        if (ra !== undefined) return -1;
        if (rb !== undefined) return 1;
        return b.updatedAt - a.updatedAt;
      });
      break;
    }
    case 'name-asc':
      copy.sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }));
      break;
    case 'created-desc':
      copy.sort((a, b) => b.createdAt - a.createdAt);
      break;
    case 'updated-desc':
    default:
      copy.sort((a, b) => b.updatedAt - a.updatedAt);
      break;
  }
  return copy;
}

/** Extract entry IDs preserving order. */
export function extractLibraryEntryIds<T extends { readonly id: string }>(
  entries: readonly T[]
): string[] {
  return entries.map((entry) => entry.id);
}

/** Compute the updated manual library ID ordering for swap, insert-before, or insert-after. */
export function reorderManualLibraryIds(params: ReorderManualLibraryParams): string[] | null {
  const { entries, manualOrder, dragId, targetId, operation } = params;
  if (!dragId || dragId === targetId) return null;
  const validIds = new Set(entries.map((entry) => entry.id));
  const baseOrder = (manualOrder.length > 0 ? manualOrder : entries.map((entry) => entry.id))
    .filter((id) => validIds.has(id));
  if (!baseOrder.includes(dragId)) baseOrder.push(dragId);
  if (!baseOrder.includes(targetId)) baseOrder.push(targetId);

  const withoutDrag = baseOrder.filter((id) => id !== dragId);
  const targetIdxWithoutDrag = withoutDrag.indexOf(targetId);
  if (targetIdxWithoutDrag < 0) return null;

  if (operation === 'swap') {
    const dragIdx = baseOrder.indexOf(dragId);
    const targetIdx = baseOrder.indexOf(targetId);
    if (dragIdx < 0 || targetIdx < 0) return null;
    const swapped = [...baseOrder];
    swapped[dragIdx] = targetId;
    swapped[targetIdx] = dragId;
    return swapped;
  }

  const insertIdx = operation === 'insert-after' ? targetIdxWithoutDrag + 1 : targetIdxWithoutDrag;
  const reordered = [...withoutDrag];
  reordered.splice(insertIdx, 0, dragId);
  return reordered;
}

/** Format an unknown error thrown by a hearing library action. */
export function formatLibraryError(err: unknown): string {
  return err instanceof Error ? err.message : 'Library action failed';
}

/** Build the UI state patch after saving a project entry. */
export function buildLibrarySavedState(entry: HearingProjectRef): LibrarySavedState {
  return {
    selectedProjectId: entry.id,
    projectName: entry.name,
    libraryMessage: `saved · ${entry.name}`
  };
}

/** Return a copy of `order` with `id` removed. */
export function removeIdFromOrder(order: readonly string[], id: string): string[] {
  return order.filter((item) => item !== id);
}

/** Build the UI state patch after deleting the selected project entry. */
export function buildLibraryDeletedState(input: {
  readonly selectedProjectName?: string | null;
  readonly projectName: string;
}): LibraryDeletedState {
  const deletedName = input.selectedProjectName ?? input.projectName;
  return {
    selectedProjectId: null,
    deletedName,
    libraryMessage: `deleted · ${deletedName}`
  };
}

/** Build the UI state patch after selecting a stored entry onto the workbench. */
export function buildLibrarySelectedState(entry: HearingProjectRef): LibrarySelectedState {
  return {
    selectedProjectId: entry.id,
    projectName: entry.name,
    auditionValueSource: 'stored-entry',
    auditionError: null,
    libraryMessage: `loaded onto workbench · values active · ${entry.name}`
  };
}

/** Build the UI state patch after loading a stored entry. */
export function buildLibraryLoadedState(entry: HearingProjectRef): LibraryLoadedState {
  return {
    selectedProjectId: entry.id,
    projectName: entry.name,
    libraryMessage: `loaded · ${entry.name}`
  };
}

/** Trim a non-empty string or return `undefined`. */
export function trimOptionalString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Parse and normalize a persisted carrier-editor navigation intent payload. */
export function parseCarrierEditorIntent(
  raw: unknown,
  nowMs: number = Date.now()
): CarrierEditorIntent | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const token = trimOptionalString(rec.token) ?? `carrier-editor:${nowMs.toString(36)}`;
  const createdAt =
    typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) ? rec.createdAt : nowMs;
  const reason: CarrierEditorIntentReason =
    rec.reason === 'missing-pink-plan' || rec.reason === 'edit-audio-paint-entry'
      ? rec.reason
      : 'edit-audio-paint-entry';
  const focusTarget: CarrierEditorFocusTarget =
    rec.focusTarget === 'library' ? 'library' : 'melodic-pink-send';

  return {
    token,
    createdAt,
    reason,
    materialEntryId: trimOptionalString(rec.materialEntryId),
    materialName: trimOptionalString(rec.materialName),
    carrierProjectId: trimOptionalString(rec.carrierProjectId),
    carrierProjectName: trimOptionalString(rec.carrierProjectName),
    machineId: trimOptionalString(rec.machineId),
    prism: trimOptionalString(rec.prism),
    focusTarget
  };
}
