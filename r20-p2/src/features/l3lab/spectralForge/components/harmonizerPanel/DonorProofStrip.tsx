import type { DonorProofKind } from '../../donorV2/donorHearingPlayback';
import type { DonorRegisterPolicy } from '../../donorV3/donorBodyModel';
import type { DonorRenderMethod } from '../../donorHybrid/donorHybridModel';

export type DonorProofSelection = DonorProofKind | 'carrier';

export function DonorProofStrip({
  ready, active, similarity, eventCount, onSelect, registerPolicy = 'resonance', registerAvailable = false, onRegisterPolicy,
  renderMethod = 'spectral', hybridAvailable = false, onRenderMethod,
}: {
  ready: boolean;
  active: DonorProofSelection | null;
  similarity?: number;
  eventCount?: number;
  onSelect?: (kind: DonorProofSelection) => void;
  registerPolicy?: DonorRegisterPolicy;
  registerAvailable?: boolean;
  onRegisterPolicy?: (policy: DonorRegisterPolicy) => void;
  renderMethod?: DonorRenderMethod;
  hybridAvailable?: boolean;
  onRenderMethod?: (method: DonorRenderMethod) => void;
}) {
  const entries: Array<[DonorProofSelection, string, string]> = [
    ['original', 'Original', 'Markierter Donor-Klangkörper'],
    ['reconstruction', 'Modell', 'Rekonstruktion ohne Carrier'],
    ['transposed', '+7', 'Rekonstruktion sieben Halbtöne höher'],
    ['carrier', 'Figur', 'Donor-Körper in der gemalten Figur'],
  ];
  return (
    <div className="mt-2 rounded border border-violet-900/60 bg-black/25 p-2" aria-label="Donor-Vergleichsstrecke">
      <div className="flex items-center justify-between gap-2 text-[10px] text-neutral-400">
        <span>Original → Modell → +7 → Figur</span>
        {renderMethod === 'spectral' && Number.isFinite(similarity) ? <span title="Spektrale Nähe von Original und Modell; keine Bewertung der Wiedererkennbarkeit">Spektral: {Math.round((similarity ?? 0) * 100)}%</span> : null}
      </div>
      <div className="mt-1 grid grid-cols-4 gap-1">
        {entries.map(([kind, label, title]) => (
          <button key={kind} type="button" disabled={!ready || !onSelect}
            aria-pressed={active === kind} title={title}
            onClick={() => onSelect?.(kind)}
            className={`min-h-8 rounded border px-1 text-[10px] ${active === kind ? 'border-violet-300 bg-violet-800 text-white' : 'border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-violet-600'} disabled:cursor-not-allowed disabled:opacity-40`}>
            {label}
          </button>
        ))}
      </div>
      {(eventCount ?? 0) > 1 ? <div className="mt-1 text-[10px] text-amber-200">Stärkster von {eventCount} Klangkörpern verwendet</div> : null}
      {ready && onRenderMethod ? <label className="mt-2 block text-[10px] text-neutral-400">
        Klangweg
        <select aria-label="Donor-Klangweg" value={renderMethod}
          onChange={event => onRenderMethod(event.target.value as DonorRenderMethod)}
          className="mt-1 w-full min-w-0 rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-neutral-200">
          <option value="hybrid" disabled={!hybridAvailable}>Originalkörper · Hybrid</option>
          <option value="spectral">Spektral · F2</option>
        </select>
        {renderMethod === 'hybrid' ? <span className="mt-1 block text-violet-200">Klangkörper aus der Aufnahme; Dauer und Tonhöhe aus der Figur.</span> : null}
        {!hybridAvailable ? <span className="mt-1 block text-amber-200">Für Hybrid bitte einen Klangkörper bis 8 Sekunden auswählen.</span> : null}
      </label> : null}
      {registerAvailable && onRegisterPolicy ? <label className="mt-2 block text-[10px] text-neutral-400">
        Register
        <select aria-label="Donor-Register" value={registerPolicy} disabled={!ready}
          onChange={event => onRegisterPolicy(event.target.value as DonorRegisterPolicy)}
          className="mt-1 w-full min-w-0 rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-neutral-200">
          <option value="resonance">Resonanzen halten</option>
          <option value="partials">Obertöne mitführen</option>
        </select>
      </label> : null}
    </div>
  );
}
