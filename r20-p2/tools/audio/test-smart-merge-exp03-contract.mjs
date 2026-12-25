import fs from 'node:fs';
import path from 'node:path';

const root = process.env.XENSONAR_SOURCE_ROOT || process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const host = read('src/features/xensonar/browserImplant/worklet/browserC11Host.ts');
const processor = read('src/features/xensonar/browserImplant/worklet/processor.ts');
const analyzer = read('tools/analyze-xensonar-burst-log.mjs');
const marker = read('src/features/xensonar/diagnostics/useAudioBurstMarkerHotkey.ts');

const checks = {
  experiment02_direct_mirror_retained:
    host.includes('for (const candidate of targets)') &&
    !host.includes('const desired = new Set<AudioNode>()'),
  salvage_transport_metrics_retained:
    host.includes('transportPeakInFlightRecords') &&
    host.includes('transportAvailableRecords'),
  salvage_consumer_totals_retained:
    host.includes('observeConsumerTotals') &&
    host.includes('observeRecordResult'),
  salvage_hot_buffer_result_piggyback_retained:
    host.includes('if(Number.isFinite(m.result))this.observeRecordResult(m)'),
  salvage_processor_cumulative_totals_retained:
    processor.includes('kernelAcceptedTotal') && processor.includes('startedTotal'),
  experiment02_forensics_generation_validity_retained:
    analyzer.includes('DROPOUT_CORRELATION_MAX_GAP_MS = 512') &&
    analyzer.includes('postMasterSameGeneration') &&
    analyzer.includes('postMasterComparable'),
  experiment02_marker_input_timing_retained:
    marker.includes('inputQueueDelayMs') && marker.includes('handledPerfNowMs'),
};

const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
console.log(JSON.stringify({ pass: failed.length === 0, checks, failed }, null, 2));
if (failed.length) process.exit(1);
