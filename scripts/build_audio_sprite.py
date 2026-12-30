"""Build the compact Scattershift SFX sprite from the local Sound FX Starter Pack.

Requires Python 3 and ffmpeg (set FFMPEG to the executable if it is not on PATH).
Run:  python scripts/build_audio_sprite.py
Outputs public/audio/sfx.mp3 and src/audio/sfxManifest.js.
"""
import os, shutil, subprocess, sys, tempfile, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACK = ROOT / "desktop" / "Sound FX Starter Pack Vol. 1"
OUT_SPRITE = ROOT / "public" / "audio" / "sfx.mp3"
OUT_MANIFEST = ROOT / "src" / "audio" / "sfxManifest.js"
GAP = 0.075
RATE = 44100
BITRATE = "64k"

# name: source, start, end, fade_in, fade_out
CUES = {
    "lane": ("Retro/Slide.wav", 0.0, 0.19, 0.005, 0.06),
    "start": ("Retro/Start.wav", 0.0, 1.0, 0.01, 0.18),
    "coin": ("Medieval/Loot Gold.wav", 0.0, 0.53, 0.005, 0.09),
    "shoot": ("Sci-Fi/Pulse Sniper.wav", 0.0, 0.30, 0.003, 0.09),
    "emptyClick": ("UI & Menus/Click Bounce.wav", 0.0, 0.17, 0.003, 0.05),
    "uiClick": ("UI & Menus/Click Bounce.wav", 0.0, 0.17, 0.003, 0.05),
    "smash": ("Hollywood/Wooden Crate Destruction.wav", 0.0, 0.55, 0.004, 0.18),
    "milestone": ("UI & Menus/Achievement.wav", 0.0, 0.95, 0.008, 0.22),
    "bestFell": ("Jingles & Stingers/Success.wav", 0.0, 1.25, 0.008, 0.3),
    "streakLost": ("Retro/Damage.wav", 0.0, 0.27, 0.004, 0.08),
    "boostReady": ("UI & Menus/Notification.wav", 0.0, 0.50, 0.004, 0.1),
    "boostStart": ("Motions and Impacts/Whoosh Cyberwave.wav", 0.16, 1.16, 0.03, 0.3),
    "boostEnd": ("Motions and Impacts/Whoosh Cyberwave.wav", 0.95, 1.75, 0.04, 0.28),
    "multiplierUp": ("Retro/Combo.wav", 0.0, 0.75, 0.008, 0.16),
    "rankUp": ("Jingles & Stingers/Level Up.wav", 0.0, 1.15, 0.008, 0.28),
    "shieldUp": ("Sci-Fi/Force Armor.wav", 0.04, 0.79, 0.015, 0.24),
    "shieldBreak": ("Medieval/Shield Block.wav", 0.0, 0.30, 0.004, 0.08),
    "setPiece": ("Jingles & Stingers/Area Discovered.wav", 0.0, 0.85, 0.008, 0.24),
    "jump": ("Retro/Jump.wav", 0.0, 0.34, 0.006, 0.1),
    "crash": ("Hollywood/Mega Bomb.wav", 0.0, 0.85, 0.004, 0.26),
    "closeCall": ("Motions and Impacts/Swoosh Machines.wav", 0.0, 0.32, 0.02, 0.14),
    "nitro": ("Retro/Power Up.wav", 0.0, 0.52, 0.006, 0.12),
    "ammo": ("Hollywood/Heavy Gun Reload.wav", 0.0, 0.62, 0.004, 0.12),
    "ice": ("Magic/Ice Attack.wav", 0.0, 0.65, 0.006, 0.22),
    "geyser": ("Magic/Fire Attack.wav", 0.0, 0.75, 0.006, 0.24),
    "debris": ("Hollywood/Deathpunch.wav", 0.0, 0.33, 0.004, 0.1),
    "tank": ("Hollywood/Mini Rocket Shot.wav", 0.0, 0.60, 0.004, 0.2),
    "bossPhase": ("Motions and Impacts/Riser Distorted Wave.wav", 0.0, 1.0, 0.006, 0.22),
    "synergy": ("Medieval/Weapon Upgrade.wav", 0.0, 0.37, 0.006, 0.12),
    "uiSelect": ("UI & Menus/Equip.wav", 0.0, 0.35, 0.004, 0.12),
    "uiError": ("UI & Menus/Error.wav", 0.0, 0.33, 0.004, 0.1),
}

def find_ffmpeg():
    exe = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
    if exe: return exe
    candidates = [
        Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft/WinGet/Packages",
        Path(r"C:\Program Files"),
    ]
    for base in candidates:
        if base.exists():
            for match in base.glob("**/ffmpeg.exe"):
                return str(match)
    raise SystemExit("ffmpeg not found. Install it or set FFMPEG=/path/to/ffmpeg")

def render_clip(ffmpeg, src, start, end, fade_in, fade_out, dest):
    dur = end - start
    filters = (
        f"atrim=start={start:.4f}:end={end:.4f},asetpts=PTS-STARTPTS,"
        f"afade=t=in:st=0:d={fade_in:.4f},"
        f"afade=t=out:st={max(0.0, dur - fade_out):.4f}:d={fade_out:.4f},"
        f"loudnorm=I=-17:TP=-1.5:LRA=7"
    )
    subprocess.run([
        ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(src),
        "-af", filters, "-ac", "1", "-ar", str(RATE), "-c:a", "pcm_s16le", str(dest),
    ], check=True)

def read_pcm(path):
    with wave.open(str(path), "rb") as w:
        assert w.getnchannels() == 1 and w.getframerate() == RATE and w.getsampwidth() == 2, path
        return w.readframes(w.getnframes())

def main():
    ffmpeg = find_ffmpeg()
    if not PACK.exists():
        raise SystemExit(f"Sound pack folder not found: {PACK}")
    OUT_SPRITE.parent.mkdir(parents=True, exist_ok=True)
    clips = {}
    chunks = []
    gap_frames = int(RATE * GAP)
    gap = b"\x00\x00" * gap_frames
    cursor = 0
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        for name, (rel, start, end, fade_in, fade_out) in CUES.items():
            src = PACK / rel
            if not src.exists(): raise SystemExit(f"Missing cue source: {src}")
            wav = tmp / f"{name}.wav"
            render_clip(ffmpeg, src, start, end, fade_in, fade_out, wav)
            pcm = read_pcm(wav)
            frames = len(pcm) // 2
            duration = frames / RATE
            if name == "uiClick":
                clips[name] = dict(clips["emptyClick"])
                continue
            start_sec = cursor / RATE
            clips[name] = {"start": round(start_sec, 4), "duration": round(duration, 4)}
            chunks.extend([pcm, gap])
            cursor += frames + gap_frames
        wav_path = tmp / "sprite.wav"
        with wave.open(str(wav_path), "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
            w.writeframes(b"".join(chunks))
        subprocess.run([
            ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav_path),
            "-af", "volume=-1.5dB", "-codec:a", "libmp3lame", "-b:a", BITRATE, "-ar", str(RATE), "-ac", "1",
            "-id3v2_version", "0", "-write_xing", "1", str(OUT_SPRITE),
        ], check=True)
    manifest = "// Generated by scripts/build_audio_sprite.py from Sound FX Starter Pack Vol. 1.\n"
    manifest += "// Offsets are seconds into the decoded audio sprite (mono MP3, 64 kbps).\n"
    manifest += "export const SFX_SPRITE = " + json_dump({"clips": clips}, indent=2) + ";\n"
    OUT_MANIFEST.write_text(manifest, encoding="utf-8")
    sprite_size = OUT_SPRITE.stat().st_size
    total_dur = cursor / RATE
    print(f"Wrote {OUT_SPRITE.relative_to(ROOT)} ({sprite_size/1024:.1f} KB) with {len(clips)} cues, {total_dur:.1f}s of audio")

def json_dump(obj, indent=0):
    # compact deterministic JS-friendly JSON with 2-space indentation
    import json
    return json.dumps(obj, indent=indent, separators=(",", ": "))

if __name__ == "__main__":
    main()
