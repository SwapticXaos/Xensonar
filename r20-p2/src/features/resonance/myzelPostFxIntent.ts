import type { MyzelPostFxGroupId } from "../xensonar/architecture/machineRoomTypes";

type MyzelScopedSourceKey = "particles" | "drone" | "waves" | "myzel" | "forge";

export type MyzelPostFxSourceKey = MyzelScopedSourceKey;

export type MyzelPostFxTelemetry = {
  focusLabel: string;
  totalSend: number;
  weights: Record<MyzelScopedSourceKey, number>;
  colorHz: number;
  spaceMs: number;
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const SOURCE_KEYS: MyzelScopedSourceKey[] = ["particles", "drone", "waves", "myzel", "forge"];

const FOCUS_WEIGHTS: Record<MyzelPostFxGroupId, Record<MyzelScopedSourceKey, number>> = {
  master: { particles: 0.78, drone: 0.78, waves: 0.72, myzel: 0.84, forge: 0.7 },
  particles: { particles: 1.0, drone: 0.18, waves: 0.34, myzel: 0.12, forge: 0.14 },
  drone: { particles: 0.16, drone: 1.0, waves: 0.18, myzel: 0.3, forge: 0.2 },
  waves: { particles: 0.22, drone: 0.14, waves: 1.0, myzel: 0.12, forge: 0.32 },
  forge: { particles: 0.14, drone: 0.22, waves: 0.28, myzel: 0.16, forge: 1.0 },
};

export const FOCUS_LABELS: Record<MyzelPostFxGroupId, string> = {
  master: "Master",
  particles: "Partikel",
  drone: "Drone",
  waves: "Wellenstarter",
  forge: "Forge Material",
};

export type MyzelPostFxParams = {
  enabled: boolean;
  focusGroup: MyzelPostFxGroupId;
  depth: number;
  parallel: number;
  sourceLevels: Record<MyzelPostFxSourceKey, number>;
  liveMasterShares: { main: number; drone: number; rhythm: number; space: number };
};

/** Warm control data: no AudioNodes, clock, queues or renderer ownership. */
export type MyzelPostFxIntent = {
  particlesSend: number; droneSend: number; wavesSend: number;
  myzelSend: number; forgeSend: number;
  highpassHz: number; lowpassHz: number; colorHz: number; colorGain: number;
  delaySec: number; feedbackGain: number; wetGain: number; outputGain: number;
  curveAmount: number;
  telemetry: MyzelPostFxTelemetry;
};
const SEND_KEYS = { particles: 'particlesSend', drone: 'droneSend', waves: 'wavesSend', myzel: 'myzelSend', forge: 'forgeSend' } as const;

export const deriveMyzelPostFxIntent = (params: MyzelPostFxParams): MyzelPostFxIntent => {
  const enabled = params.enabled;
  const depth = clamp(params.depth, 0, 1);
  const parallel = clamp(params.parallel, 0, 1);
  const focusWeights = FOCUS_WEIGHTS[params.focusGroup] ?? FOCUS_WEIGHTS.master;
  const masterDensity = clamp(params.liveMasterShares.main + params.liveMasterShares.drone + params.liveMasterShares.rhythm + params.liveMasterShares.space, 0, 1);
  const sendScale = enabled ? parallel * (0.18 + depth * 0.82) : 0;

  let totalSend = 0;
  const weights = { particles: 0, drone: 0, waves: 0, myzel: 0, forge: 0 } as Record<MyzelScopedSourceKey, number>;

  const intent: MyzelPostFxIntent = {
    particlesSend: 0, droneSend: 0, wavesSend: 0, myzelSend: 0, forgeSend: 0,
    highpassHz: 0, lowpassHz: 0, colorHz: 0, colorGain: 0,
    delaySec: 0, feedbackGain: 0, wetGain: 0, outputGain: 0,
    curveAmount: 0.12 + depth * 0.42,
    telemetry: { focusLabel: FOCUS_LABELS[params.focusGroup], totalSend: 0, weights, colorHz: 0, spaceMs: 0 },
  };

  SOURCE_KEYS.forEach((key) => {
    const activity = clamp(params.sourceLevels[key], 0, 1);
    const focus = focusWeights[key] ?? 0;
    const masterLean = params.focusGroup === "master" ? 0.76 + masterDensity * 0.24 : 1;
    const weight = clamp(sendScale * focus * (0.28 + activity * 0.72) * masterLean, 0, 1.1);
    intent[SEND_KEYS[key]] = weight;
    weights[key] = clamp(weight, 0, 1);
    totalSend += weights[key];
  });

  const colorHz = params.focusGroup === "drone"
    ? 320 + depth * 860
    : params.focusGroup === "particles"
      ? 2300 + depth * 2600
      : params.focusGroup === "waves"
        ? 1600 + depth * 2200
        : params.focusGroup === "forge"
          ? 820 + depth * 1650
          : 1100 + depth * 1900;

  const lowpassHz = params.focusGroup === "drone"
    ? 1800 + depth * 2600
    : params.focusGroup === "particles"
      ? 3400 + depth * 5400
      : params.focusGroup === "waves"
        ? 2800 + depth * 4300
        : params.focusGroup === "forge"
          ? 2200 + depth * 3200
          : 2600 + depth * 4200;

  const highpassHz = params.focusGroup === "drone"
    ? 40 + depth * 80
    : params.focusGroup === "particles"
      ? 180 + depth * 220
      : params.focusGroup === "waves"
        ? 120 + depth * 180
        : params.focusGroup === "forge"
          ? 90 + depth * 120
          : 70 + depth * 120;

  const delaySec = params.focusGroup === "drone"
    ? 0.16 + depth * 0.14
    : params.focusGroup === "particles"
      ? 0.045 + depth * 0.08
      : params.focusGroup === "waves"
        ? 0.065 + depth * 0.1
        : params.focusGroup === "forge"
          ? 0.095 + depth * 0.12
          : 0.11 + depth * 0.12;

  intent.highpassHz = highpassHz;
  intent.lowpassHz = lowpassHz;
  intent.colorHz = colorHz;
  intent.colorGain = enabled ? (-1 + depth * 6) : 0;
  intent.delaySec = delaySec;
  intent.feedbackGain = enabled ? clamp(0.08 + depth * 0.34 + parallel * 0.12, 0, 0.52) : 0;
  intent.wetGain = enabled ? clamp(0.1 + parallel * 0.58 + depth * 0.2, 0, 0.95) : 0;
  intent.outputGain = enabled ? clamp(0.18 + totalSend * 0.22, 0.14, 0.68) : 0;

  intent.telemetry.totalSend = clamp(totalSend / SOURCE_KEYS.length, 0, 1);
  intent.telemetry.colorHz = colorHz;
  intent.telemetry.spaceMs = delaySec * 1000;
  return intent;
};
