// The words of Xensonar: structures that several parts of the app hand to each other. Zero runtime bytes.
//
// In the source they are written short: /** @type {Xen.LoopComposer} */
// A structure that only one part uses stays with that part and is written with its path:
// /** @type {import('../ts/wave/spectralPaint').PaintStroke} */

declare namespace Xen {
  /* What a component or helper is given (src/ts/runtime/props.d.ts): `Xen.Props<'nexusRefs' | 'nParamsUI'>`. */
  type Props<Shared extends keyof import('./runtime/props').SharedState> = import('./runtime/props').Props<Shared>;
  /** A value that stays between two drawings; changing it does not draw. */
  type Ref<Value> = import('./runtime/react').Ref<Value>;

  /* Input. They serve handlers of React and of `addEventListener` alike. */
  type ClientPoint = import('./runtime/react').ClientPoint;
  type MouseInput = import('./runtime/react').MouseInput;
  type PointerInput = import('./runtime/react').PointerInput;
  type KeyInput = import('./runtime/react').KeyInput;
  type WheelInput = import('./runtime/react').WheelInput;
  type DragInput = import('./runtime/react').DragInput;
  type AnyInput = import('./runtime/react').AnyInput;
  type FieldInput = import('./runtime/react').FieldInput;

  /* Live Room */
  type LiveParams = import('./live/liveState').LiveParams;
  type LiveGraph = import('./live/liveState').LiveGraph;
  type LiveAgent = import('./live/liveState').LiveAgent;
  type PannerStage = import('./live/liveState').PannerStage;
  type LiveWave = import('./live/liveState').LiveWave;
  type LiveStep = import('./live/liveFrame').LiveStep;
  type FieldFrame = import('./live/liveFrame').FieldFrame;
  type SoundFrame = import('./live/liveFrame').SoundFrame;
  type SoundRequest = import('./live/liveFrame').SoundRequest;
  type LiveControls = import('./live/liveFrame').LiveControls;

  /* From the key to the sound */
  type HoldGesture = import('./live/holdGesture').HoldGesture;
  type HoldSession = import('./live/holdGesture').HoldSession;
  type WaveAttack = import('./live/waveStarterVoice').WaveAttack;
  type WaveAttackOptions = import('./live/waveStarterVoice').WaveAttackOptions;
  type WaveVoiceSpec = import('./live/waveStarterVoice').WaveVoiceSpec;
  type ToneRequest = import('./live/scheduledTone').ToneRequest;
  type ToneRuntime = import('./live/scheduledTone').ToneRuntime;
  type ActiveTone = import('./live/scheduledTone').ActiveTone;
  type CoreHost = import('./live/soundCore').CoreHost;
  type CoreRoute = import('./live/soundCore').CoreRoute;

  /* Sessions: what is open, what sounds, what is saved */
  type SessionItem = import('./live/sessionStore').SessionItem;
  type SessionState = import('./live/sessionStore').SessionState;
  type SessionPalette = import('./live/sessionStore').SessionPalette;
  type SongPerformance = import('./live/songPerformance').SongPerformance;
  type SongSources = import('./live/songPerformance').SongSources;
  type RoomSnapshot = import('./live/mainRoomBridge').RoomSnapshot;
  type EqDefinition = import('./live/equalizer').EqDefinition;
  type BassTimbre = import('./live/bassSound').BassTimbre;
  type OneShotFills = import('./live/oneShotFills').OneShotFills;
  type OneShotSlot = import('./live/oneShotFills').OneShotSlot;

  /* Holomorph */
  type HolomorphParam = import('./holomorph/holomorph').HolomorphParam;

  /* Library */
  type MaterialEntry = import('./live/materialLibrary').MaterialEntry;
  type MaterialPackage = import('./live/materialLibrary').MaterialPackage;

  /* Drums, in the Live Room and in the Melodic Loop */
  type DrumGrid = import('./live/drumMachine').DrumGrid;

  /* Melodic Loop */
  type LoopComposer = import('./melodic/composer').LoopComposer;
  type ComposerNote = import('./melodic/composer').ComposerNote;
  type ComposerTrack = import('./melodic/composer').ComposerTrack;

  /* Spectral Forge */
  type ForgeWorkspace = import('./forge/forgeWorkspace').ForgeWorkspace;
  type ForgeStore = import('./forge/forgeWorkspace').ForgeStore;
  type SpectralGrid = import('./forge/forgeWorkspace').SpectralGrid;
  type SourceAsset = import('./forge/forgeWorkspace').SourceAsset;
  type MaterialExport = import('./forge/forgeWorkspace').MaterialExport;

  /* Nodal */
  type NodalInstrument = import('./nodal/instrument').NodalInstrument;
  type NodalNode = import('./nodal/instrument').NodalNode;
  type NodalPlan = import('./nodal/nodalPlan').NodalPlan;
  type NodalVoiceOptions = import('./nodal/nodalPlan').NodalVoiceOptions;

  /* Wave Editor */
  type WaveDocument = import('./wave/wave').WaveDocument;
  type WaveSelection = import('./wave/wave').WaveSelection;

  /* Multitrack */
  type MultitrackProject = import('./multitrack/multitrack').MultitrackProject;
  type MultitrackTrack = import('./multitrack/multitrack').MultitrackTrack;
  type MultitrackClip = import('./multitrack/multitrack').MultitrackClip;

  /* Live sound engines: Nodal player */
  type NodalVoice = import('./nodal/nodalPlan').NodalVoice;
  type NodalPlayer = import('./nodal/player').NodalPlayer;
  type NodalNoteRequest = import('./nodal/player').NoteRequest;
  type NodalNoteHandle = import('./nodal/player').NoteHandle;

  /* From the composer to audio, and back from storage */
  type RenderRequest = import('./melodic/melodicRender').RenderRequest;
  type PlayRequest = import('./melodic/melodicRender').PlayRequest;
  type LoopPlayback = import('./melodic/melodicRender').LoopPlayback;
  type InstrumentBank = import('./melodic/melodicRender').InstrumentBank;

  /* The Melodic Loop as a room, and the hand on its grid */
  type MelodicProject = import('./melodic/melodicRoom').MelodicProject;
  type PlaybackControls = import('./melodic/melodicRoom').PlaybackControls;
  type GridPointer = import('./melodic/composerGestures').GridPointer;
  type ComposerDrag = import('./melodic/composerGestures').ComposerDrag;
  type NoteStamp = import('./melodic/composerGestures').NoteStamp;
}
