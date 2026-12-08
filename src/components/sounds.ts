import {createAudioPlayer, setAudioModeAsync, type AudioPlayer} from "expo-audio";
import type {ToneId} from "../core/tones";

const SOURCES: Record<ToneId | "bead_click", number> = {
  temple_bell: require("../../assets/sounds/temple_bell.wav"),
  singing_bowl: require("../../assets/sounds/singing_bowl.wav"),
  shankh: require("../../assets/sounds/shankh.wav"),
  wind_chimes: require("../../assets/sounds/wind_chimes.wav"),
  gong: require("../../assets/sounds/gong.wav"),
  soft_chime: require("../../assets/sounds/soft_chime.wav"),
  bead_click: require("../../assets/sounds/bead_click.wav")
};

const players = new Map<string, AudioPlayer>();
let modeSet = false;

function player(id: keyof typeof SOURCES): AudioPlayer | null {
  try {
    if (!modeSet) {
      modeSet = true;
      // Mix with other audio so a bead click never stops the user's bhajan playing in another app.
      void setAudioModeAsync({playsInSilentMode: true, interruptionMode: "mixWithOthers"}).catch(() => {});
    }
    let p = players.get(id);
    if (!p) {
      p = createAudioPlayer(SOURCES[id]);
      players.set(id, p);
    }
    return p;
  } catch {
    return null;
  }
}

/** Play a tone from the start. `loop` keeps it ringing until stopTone() is called. */
export function playTone(id: keyof typeof SOURCES, loop = false) {
  const p = player(id);
  if (!p) return;
  try {
    p.loop = loop;
    void p.seekTo(0).catch(() => {});
    p.play();
  } catch {}
}

export function stopTone(id?: keyof typeof SOURCES) {
  for (const [key, p] of players) {
    if (id && key !== id) continue;
    try {
      p.loop = false;
      p.pause();
    } catch {}
  }
}

/** Stop every tone except the one about to play, so two previews never overlap. */
export function previewTone(id: ToneId) {
  stopTone();
  playTone(id);
}
