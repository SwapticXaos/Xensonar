# Live-Latenz · Übergabe vom 14.12.2026

Ausgangspunkt ist `main` bei `9bbec36` (0.2.14, PR #55). Ziel ist ein direkter erster Anschlag über Tastatur, MIDI und Wave Starter in allen Live-Instrumenten, insbesondere Psy Lab, Nodal, Classic und Entrophon. Eine Verschlechterung gegenüber einer früheren Version ist bislang **nicht nachgewiesen**. Es fehlt eine Messreihe unter gleichen Bedingungen.

## Was bereits gesichert ist

Der [Versuch fe53327](https://github.com/SwapticXaos/Xensonar/commit/fe533270ee9524e0bb32846f3981826de1c051ae) liegt separat auf `perf/live-directness`. Diese Übergabe auf main enthält nur Dokumentation. Für den Vergleich den Commit separat auschecken oder auf einen Prüfzweig übernehmen.

- In `src/audio/03_recorder.js` berechnet `__c11LeadForDemand` nativ 6/7/9 ms. In `src/audio/entrophon/02_worklet_and_voice_backend.js` setzt der Classic-Pfad beim ersten Treffer mindestens 8 ms für die Reservierung an. **Nicht blind kürzen.** Der Sender setzt Bit 65536 (d1e), das Worklet verwendet bei diesem Flag den aktuellen Renderframe. Der Host prüft die Frist vor der Übergabe. Kürzen kann unter Last Noten kosten.
- `native/desktop/Resources/native_audio_shim.js` schickt normale Port-Nachrichten am nächsten Microtask. Der 6-ms-Timer für kontinuierliche Parameter wird bereits bei Noten aufgehoben. Lange synchrone Arbeit nach postMessage kann die Übergabe trotzdem verzögern. Der Versuch schickt bei laufendem nativem Kontext einmal pro synchronem Burst die bisherige Befehlsfolge einschließlich des ersten Live-C11-Plans oder Nodal-firstHit sofort. Weitere Nachrichten bleiben gebündelt. Offene Risiken sind zeitlicher Versatz innerhalb eines Akkords, zusätzliche IPC-Last und zu frühe Übergabe vor nachfolgenden Routing-Befehlen. Keine Änderung an Browser-Engine, Klanghüllkurven oder Audiopuffern.
- Neuer Test vor Änderung rot, danach 61/61 grün mit `node --test tests/{desktop_live_latency,desktop_linux_parity,native_transport_order,omega_c11_legacy_lifecycle}.test.cjs`. Linux-Release gebaut, 12 von 12 CTests grün. Der früher rote Linux-Updater-Test in desktop_live_latency prüfte einen veralteten Ausdruck. Der Versuch prüft die tatsächliche Weitergabe von buildId über currentBuild an appBuild. Dieser Fehler belegt keine höhere Latenz.

## Historische Referenzen und rote Tests

| Stand | Messpunkt und Ergebnis |
| --- | --- |
| [4a97b0a, KEY-ATTACK-01](PATCH_KEY-ATTACK-01.md) | Chromium, Standardklang, je 10 Tasten. Erster Klang nach Tastenevent 7–14 ms ohne Last, 8–11 ms bei 25/40 ms simulierter Last. Vorher einzelne Ausreißer bis 196 ms. Psy Lab 0–3 ms bis zur Notennachricht, Start innerhalb eines Blocks. Presetabhängiger Pegelanstieg separat messen. |
| [507ad4a, Native Graph](PLAN_NATIVE-GRAPH-01.md) | Linux, Webview 42 ms, native Engine 28 ms, davon 23 ms von PulseAudio gemeldet. Anderer Messpunkt als die Chromium- und Port-Messungen. |
| [Linux-Audit](AUDIT_BROWSER_LINUX_2026-12-12.md) | Cursor und nächster Animationsframe sind Grafikmessungen. Daraus lässt sich keine Audio-Latenz ableiten. |

KEY-ATTACK-01 nennt thunder_one_clock, hwkeyboard_touch und nodal_hold_stale_clock als grün. live_tempo_hold war schon damals in zwei von drei Läufen auf beiden Vergleichsständen rot. Er misst die Hold-Schritte beim Tempowechsel. [GitHub build-check auf 9bbec36](https://github.com/SwapticXaos/Xensonar/actions/runs/49303541109) meldet unter anderem psylab_live_grid, room5_live_psylab_xgradient und key_hang_matrix. Diese prüfen Tonraster, Makroverlauf und Tastenfreigabe. Die Annotationen belegen keinen überschrittenen Anschlaggrenzwert. Lokale Chromium-Wiederholung dieser drei und live_tempo_hold beim Laden der file-URL durch ERR_BLOCKED_BY_ADMINISTRATOR gestoppt. Probe über erlaubten lokalen HTTP-Server bereitstellen. [Desktop-Lauf](https://github.com/SwapticXaos/Xensonar/actions/runs/49303541138) Linux und Windows grün, macOS ohne Runner abgebrochen.

## Nächster Durchlauf

1. Vergleich auf identischem Gerät mit derselben Samplerate, Puffergröße, Engine, Session und kurzen Presets. Browser ab 4a97b0a, Desktop ab 5b8e3f6, jeweils gegen 9bbec36 und fe53327. Je 100 kurze, lange und gleichzeitige Anschläge, Kaltstart separat. Event → postMessage → Worklet-Empfang → erster PCM-Frame → physischer Ausgang getrennt erfassen. Median, p95, Ausfälle, Akkordspreizung, hängende Stimmen und Underruns protokollieren. Kein Sieger aus verschiedenen Messpunkten ableitbar.
2. **Psy Lab zuerst.** In src/post-oct/034-xen-room-psylab.js sendet PsyEngine.noteOn direkt t=on, setParam sammelt dagegen bis requestAnimationFrame. startVoice kann Makro 37 direkt vor noteOn setzen. Prüfen, ob der erste Block noch mit dem alten Wert beginnt. Falls bestätigt, nur ausstehende Parameter vor noteOn in Reihenfolge senden und Doppelsendungen vermeiden. Native Sofortübergabe für xen-psylab-v1 gesondert testen. Der Versuch erfasst Psy Lab noch nicht. Glass Kalimba und Acid Zap als schnelle Referenz verwenden.
3. **Nodal und weitere Live-Pfade.** In src/nodal/12_surface_runtime.js die 3/2,7 ms gegen explizite Hold-Starts mit +8 ms prüfen. In 04_audio_runtime.js firstHit, 350-ms-Toleranz und Freigabe prüfen. Partikel und geplante Stimmen von direkten Anschlägen trennen. In src/audio/07_governor_and_drums.js prüfen, ob RCe beim Übergang zu tryAttack die Hold-Zeitstempel verliert. Entrophon, Samples, MIDI und Plugin-Lanes separat verfolgen. Keine pauschale Beschleunigung der Folgepulse.
4. Bestehende Tests mit unveränderten Grenzen wiederholen, einschließlich live_tempo_hold, psylab_sustain_expression_eq, psylab_key_orphan, hwkeyboard_live und der oben genannten roten Fälle. Vor Übernahme Linux-Release neu bauen, CTest, selftest_native und selftest_rooms_native ausführen.

## Reproduzierbare isolierte Port-Probe

Als JS-Datei über XEN_DESKTOP_SELFTEST_SCRIPT mit XEN_DESKTOP_SELFTEST=1 und XEN_DESKTOP_NATIVE_ENGINE=1 wie in desktop.yml starten. Nur in einem frischen Testkontext verwenden. Ein Echo-Prozessor ersetzt den Synth. Gemessen wird die Differenz zwischen geschätzter Audiozeit beim Senden und Empfangsframe, ohne Hardwareausgabe. Index 0 ist die Kontrolle, Index 1 das Live-Bit. Für die Leerlaufkontrolle 10 durch 0 ersetzen.

Vorhandenes Linux-Release vor dem Patch, JACK Dummy 48 kHz, 256 Frames, je 40 Messungen pro Variante. Bei 10 ms künstlicher Folgearbeit betrug der Median in beiden Gruppen 13,33 ms, ohne Folgearbeit 2,67 ms. Das ist eine synthetische Ausgangsmessung. Ein Gewinn des Kandidaten ist noch zu verifizieren.

```js
const ctx=new AudioContext(), wait=ms=>new Promise(r=>setTimeout(r,ms));
await ctx.resume();
await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([`registerProcessor('xensonar-c11-host',class extends AudioWorkletProcessor{
constructor(){super(); this.port.onmessage=e=>this.port.postMessage({f:currentFrame});}
process(){return true;}
})`],{type:'text/javascript'})));
const w=new AudioWorkletNode(ctx,'xensonar-c11-host',{numberOfInputs:0,outputChannelCount:[2]});
w.connect(ctx.destination);
await wait(600);
const samples=[[],[]];
for(let i=0;i<84;i++){
 const mode=(i%4===0||i%4===3)?1:0;
 const words=new Uint32Array(64);words[0]=2|(mode?65536:0);
 const reply=new Promise(r=>w.port.onmessage=e=>r(e.data.f));
 const start=ctx.currentTime, t=performance.now();
 w.port.postMessage({type:'HOT_TONE_PLAN',buffer:words.buffer});
 while(performance.now()-t<10){}
 const f=await reply;
 if(i>=4)samples[mode].push(f*1000/ctx.sampleRate-start*1000);
 await wait(15);
}
await ctx.close();
const stats=samples.map(list=>{list.sort((a,b)=>a-b);return {n:list.length,median:list[20],p90:list[36]}});
__xenSelfTestReport({pass:true,stats});
```
