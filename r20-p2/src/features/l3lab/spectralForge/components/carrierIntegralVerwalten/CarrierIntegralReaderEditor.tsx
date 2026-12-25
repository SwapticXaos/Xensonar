import type { CarrierIntegralSynthLabSelection } from '../../integral/carrierIntegralSynthLab';
import { CECILIA_VOICE_PRESETS, resolveReaderParams, type CarrierIntegralReaderParams, type PolytraceReader } from '../../integral/carrierIntegralReaderSettings';
import { numberSlider } from './CarrierIntegralNumberSlider';
type Props = {
    reader: PolytraceReader;
    synthLab: CarrierIntegralSynthLabSelection;
    update: (patch: Partial<Pick<CarrierIntegralSynthLabSelection, 'readerSettings' | 'source'>>) => void;
    available: boolean;
    busy: boolean;
    preview: () => void;
    compact?: boolean;
};
export function CarrierIntegralReaderEditor({ reader, synthLab, update, available, busy, preview, compact = false }: Props) {
    const params = resolveReaderParams(reader, synthLab.readerSettings);
    const name = reader === 'vocal' ? 'Cecilia' : reader === 'fm' ? 'Antonia' : 'Bert';
    const change = (key: keyof CarrierIntegralReaderParams, value: number) => update({ source: 'user', readerSettings: { ...synthLab.readerSettings, [reader]: { ...synthLab.readerSettings?.[reader], [key]: value } } });
    const slider = (key: keyof CarrierIntegralReaderParams, label: string, min: number, max: number, step: number, format?: (value: number) => string) => <div key={key}>{numberSlider({ label, value: params[key], min, max, step, format: reader !== 'vocal' && ['attackMs', 'releaseMs', 'glideMs'].includes(key) && synthLab.readerSettings?.[reader]?.[key] === undefined ? () => 'Figur · auto' : format, onChange: value => change(key, value) })}</div>;
    return <details open={!compact} className="rounded-xl border border-fuchsia-800/60 bg-neutral-950/75 p-3 text-neutral-200" data-cecilia-reader-lab={reader}>
    <summary className="cursor-pointer text-sm font-semibold text-fuchsia-100">Zündlabor · {name}</summary>
    <div className="mt-2 flex justify-end">
      <button type="button" onClick={() => update({ source: 'user', readerSettings: { ...synthLab.readerSettings, [reader]: {} } })} className="rounded border border-neutral-700 px-2 py-1 text-xs">{name} zurücksetzen</button></div>
    <p className="my-2 text-xs text-neutral-400">{reader === 'vocal' ? 'Fester Vokalkörper aus der P1.2-Vibrato-Referenz. Die Figur führt die Töne; Mundraum und Stimmbewegung formen den Klang.' : reader === 'fm' ? 'FM-Körper mit eigener Modulation. Die Figur führt gleichzeitig gezeichnete Stimmen.' : 'Prismatischer Säge-/Faltkörper. Die Klangfarbe steuert die Schärfe des Körpers.'}</p>
    {reader === 'vocal' && <div className="mb-3 flex flex-wrap gap-1">{CECILIA_VOICE_PRESETS.map(preset => <button key={preset.label} type="button" className="rounded border border-fuchsia-800 px-2 py-1 text-xs hover:bg-fuchsia-950" onClick={() => update({ source: 'user', readerSettings: { ...synthLab.readerSettings, vocal: { ...preset.params } } })}>{preset.label}</button>)}</div>}
    <div className="mb-2 text-[10px] uppercase tracking-wider text-cyan-300">Figur und Spielweise</div>
    <div className="grid grid-cols-2 gap-2">
      {slider('maxVoices', 'Stimmen', 1, 20, 1)}
      {slider('glideMs', 'Tonübergang', 0, 180, 1, v => `${v} ms`)}
      {slider('attackMs', 'Ansprache', 2, 240, 1, v => `${v} ms`)}
      {slider('releaseMs', 'Ausklang', 8, 300, 1, v => `${v} ms`)}
      {slider('outputGain', 'Körperpegel', 0, 1.5, .01, v => `${Math.round(v * 100)} %`)}
    </div>
    <div className="mb-2 mt-3 text-[10px] uppercase tracking-wider text-fuchsia-300">{reader === 'vocal' ? 'Stimme und Mundraum' : reader === 'fm' ? 'FM-Modulation' : 'Prismatischer Körper'}</div>
    <div className="grid grid-cols-2 gap-2">
      {reader === 'vocal' ? <>
        {slider('vowel', 'Vokal · A–E–I–O–U', 0, 4, .01, v => { const names = ['A', 'E', 'I', 'O', 'U']; const lo = Math.floor(v); return v === lo ? names[lo]! : `${names[lo]} → ${names[lo + 1]} · ${Math.round((v - lo) * 100)} %`; })}
        {slider('formantShift', 'Mundraum', -10, 10, .1, v => `${v > 0 ? '+' : ''}${v.toFixed(1)} HT`)}
        {slider('breath', 'Atem', 0, 1, .01, v => `${Math.round(v * 100)} %`)}
        {slider('presence', 'Präsenz', 0, 1, .01, v => `${Math.round(v * 100)} %`)}
        {slider('vibratoCents', 'Vibrato-Tiefe', 0, 120, 1, v => `${v} ct`)}
        {slider('vibratoHz', 'Vibrato-Tempo', 2, 8, .1, v => `${v.toFixed(1)} Hz`)}
        {slider('humanize', 'Lebendigkeit', 0, 1, .01, v => `${Math.round(v * 100)} %`)}
      </> : reader === 'fm' ? slider('fmDepth', 'FM-Tiefe', 0, 4, .01, v => v.toFixed(2)) : slider('acidColor', 'Faltfarbe', 0, 2, .01, v => v.toFixed(2))}
    </div>
    <p className="my-2 text-[10px] text-neutral-500">Regler wirken auf diesen Hörpfad. {reader !== 'vocal' && '„Figur · auto“ übernimmt die bisherige Spielweise; Bewegen des Reglers setzt einen festen Wert.'} Laufende Vorschauen werden nach einer kurzen Pause aktualisiert. Beim Sichern werden die Reglerwerte je Hörpfad im Projekt gespeichert. Ausklang wirkt innerhalb der Figur; leere Stellen bleiben Pausen.</p>
    <button type="button" disabled={!available || busy} onClick={preview} className="rounded border border-fuchsia-600 px-3 py-1 text-xs disabled:opacity-40">{busy ? 'Klang wird berechnet …' : `${name} mit diesen Werten hören`}</button>
  </details>;
}
