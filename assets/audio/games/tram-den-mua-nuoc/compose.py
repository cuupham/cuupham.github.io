#!/usr/bin/env python3
"""Rebuild the original soundtrack with Python 3, NumPy and FFmpeg."""
from pathlib import Path
import json
import os
import subprocess
import tempfile
import wave

import numpy as np

OUT = Path(__file__).resolve().parent
RATE = 48000
RNG = np.random.default_rng(230817)


def times(seconds):
    return np.arange(round(RATE * seconds)) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def oscillator(t, start, end=None):
    end = start if end is None else end
    return np.sin(2 * np.pi * (start * t + (end - start) * t ** 2 / (2 * t[-1])))


def envelope(t, attack, release):
    return np.minimum(t / attack, 1) * np.clip((t[-1] - t) / release, 0, 1)


def noise(t, low, high):
    freqs = np.fft.rfftfreq(len(t), 1 / RATE)
    spectrum = np.fft.rfft(RNG.standard_normal(len(t)))
    spectrum *= (1 - np.exp(-(freqs / low) ** 2)) * np.exp(-(freqs / high) ** 2)
    return np.fft.irfft(spectrum, n=len(t)) / max(0.1, np.sqrt(high / (RATE / 2)))


def pluck(note, seconds):
    t = times(seconds)
    f = hz(note)
    fundamental = oscillator(t, f)
    harmonics = (0.23 * oscillator(t, f * 2.01) + 0.12 * oscillator(t, f * 3.02))
    signal = fundamental + harmonics * np.exp(-8 * t) + .06 * noise(t, 1800, 4400) * np.exp(-130 * t)
    return signal * np.exp(-4.8 * t) * envelope(t, .012, .17)


def pad(note, seconds, offset=0):
    t = times(seconds)
    f = hz(note)
    signal = oscillator(t, f) + .3 * oscillator(t, f * 2.002) + .13 * oscillator(t, f * 3)
    return signal * (.84 + .16 * np.sin(2 * np.pi * .61 * t + offset)) * envelope(t, .42, .42)


def drum(seconds, low=True):
    t = times(seconds)
    if low:
        signal = .7 * oscillator(t, 100, 38) + .16 * noise(t, 150, 640)
    else:
        signal = .55 * noise(t, 750, 2500) + .32 * oscillator(t, 480, 320)
    return signal * np.exp(-17 * t) * envelope(t, .003, .06)


def insert(track, start, signal, gain, pan=0):
    pos = round(start * RATE)
    count = min(len(signal), len(track))
    wind = (np.arange(count) + pos) % len(track)
    track[wind, 0] += signal[:count] * gain * np.sqrt((1 - pan) / 2)
    track[wind, 1] += signal[:count] * gain * np.sqrt((1 + pan) / 2)


def ambience(track, amount, stage):
    t = np.arange(len(track)) / RATE
    for channel in range(2):
        bed = noise(t, 330 if stage != 2 else 180, 2400)
        mood = .53 + .12 * np.sin(2 * np.pi * 3 * t / (len(t) / RATE) + channel)
        # Filtered periodic noise extends continuously across the loop boundary.
        track[:, channel] += bed * mood * amount
    for index in range(16):
        f = (1100, 1380, 822, 1640)[index % 4] * (1 + stage * .04)
        dt = times(.22)
        drop = oscillator(dt, f, f * .73) * np.exp(-28 * dt) * envelope(dt, .004, .04)
        insert(track, RNG.uniform(0, len(track) / RATE), drop, amount * 1.4, RNG.uniform(-.8, .8))


CHORDS = [(50, 57, 62, 65), (46, 53, 58, 62), (48, 55, 60, 67), (45, 52, 57, 64)]
LEAD = {
    "menu": [(0, 69), (1.5, 67), (2.5, 65), (3.25, 62)],
    "stage-1": [(0, 62), (.75, 65), (1.5, 67), (2, 69), (3.25, 65)],
    "stage-2": [(0, 57), (.5, 62), (1.75, 64), (2.5, 67), (3.5, 65)],
    "stage-3": [(0, 74), (1.25, 72), (2, 69), (3.25, 67)],
}
SHIFTS = [0, -2, 0, -5, 0, 3, -2, -5]


def score(name, bpm, bars, stage):
    beat = 60 / bpm
    track = np.zeros((round(RATE * beat * 4 * bars), 2))
    ambience(track, .02 + stage * .002, stage)
    for bar in range(bars):
        start = bar * 4 * beat
        chord = CHORDS[(bar // 2 + (1 if stage == 2 else 0)) % len(CHORDS)]
        for index, note in enumerate(chord[:3]):
            insert(track, start + index * .08, pad(note, beat * 4.4, index), .045, (index - 1) * .35)
        for step, index in [(0, 0), (1, 1), (2.5, 2), (3, 1)]:
            insert(track, start + step * beat, pluck(chord[index], .84), .09, -.3)
        phrase = LEAD[name]
        for step, note in phrase[:3 if bar % 2 else len(phrase)]:
            offset = SHIFTS[bar % 8]
            insert(track, start + step * beat, pluck(note + offset, 1.2), .13, .22)
            insert(track, start + step * beat + beat * .73, pluck(note + offset, .85), .021, -.6)
        if stage:
            insert(track, start, drum(.43), .11 + .018 * stage)
            for step in (1.5, 2.75, 3.5):
                if stage > 1 or bar % 2 == 1:
                    insert(track, start + beat * step, drum(.19, False), .046, -.37)
    return track


def boss_tracks():
    bpm, bars = 108, 16
    beat = 60 / bpm
    base = np.zeros((round(RATE * beat * 4 * bars), 2))
    chase = base.copy()
    ambience(base, .019, 3)
    for bar in range(bars):
        start = bar * 4 * beat
        chord = CHORDS[(bar // 2) % len(CHORDS)]
        for step, index in [(0, 0), (.75, 0), (1.5, 1), (2.25, 0), (3.5, 2)]:
            insert(base, start + step * beat, pluck(chord[index] - 12, .52), .20, .0)
        for step in (0, 1.5, 2.25):
            insert(base, start + step * beat, drum(.32), .17)
        insert(base, start + 2.75 * beat, drum(.22, False), .09, -.34)
        for step, note in ((.5, 74), (1, 69), (1.75, 72), (2.5, 65), (3, 69), (3.75, 62)):
            insert(chase, start + step * beat, pluck(note + SHIFTS[bar % 8], .55), .16, .33)
        insert(chase, start + beat, drum(.24, False), .11, .5)
    return base, chase


CUES = {
    # seconds, tone start/end, noise band, gain
    "jump": (.24, 345, 725, 1600, .44),
    "land": (.22, 126, 43, 480, .54),
    "dodge": (.29, 297, 103, 3100, .42),
    "hook": (.44, 475, 880, 2900, .61),
    "hook-miss": (.23, 418, 112, 1740, .36),
    "swing": (.21, 357, 88, 1900, .53),
    "hit": (.25, 161, 53, 2600, .72),
    "armor": (.35, 830, 501, 4300, .69),
    "break": (.52, 322, 94, 3200, .74),
    "pulse": (.48, 240, 713, 3420, .54),
    "pulse-hit": (.40, 367, 81, 3600, .61),
    "warning": (.28, 680, 598, 1250, .66),
    "hazard": (.58, 413, 339, 1000, .66),
    "boss-start": (.79, 142, 90, 1160, .70),
    "phase": (.91, 480, 626, 2500, .68),
    "hurt": (.39, 259, 116, 1500, .58),
}
JINGLES = {
    "oil": ((64, 67, 74), .09, .45),
    "battery": ((69, 74, 81), .075, .44),
    "checkpoint": ((62, 69, 74, 77), .11, .49),
    "light": ((62, 65, 69, 74, 81), .18, .5),
    "upgrade": ((65, 69, 72, 79), .14, .42),
    "loss": ((62, 58, 53, 50), .24, .46),
    "victory": ((62, 65, 69, 74, 81, 77, 86), .21, .46),
}


def effects():
    sounds = {}
    for key, (seconds, start, end, band, gain) in CUES.items():
        t = times(seconds)
        tone = (oscillator(t, start, end) * .67 + oscillator(t, 1.46 * start, 2.11 * end) * .19)
        if key in ("hazard", "phase", "warning"):
            beats = {"warning": 2, "hazard": 3, "phase": 4}
            tone *= np.sin(np.pi * beats[key] * t / seconds) ** 2
        layer = noise(t, max(60, band / 4), band)
        attack = .028 if key in ("hazard", "phase") else .004
        sig = tone * np.exp(-4 * t / seconds) + .38 * layer * np.exp(-7 * t / seconds)
        sounds[key] = sig * envelope(t, attack, .036) * gain
    for key, (notes, interval, gain) in JINGLES.items():
        signal = np.zeros(round(RATE * (len(notes) * interval + .66)))
        for i, note in enumerate(notes):
            item = pluck(note, .62) * gain * (1 if i == 0 else .82)
            offset = round(i * RATE * interval)
            signal[offset:offset + len(item)] += item
        sounds[key] = signal
    return sounds


def wave_dump(path, samples, ceiling):
    peak = np.max(np.abs(samples))
    if peak > ceiling:
        samples = samples * (ceiling / peak)
    output = (np.clip(samples, -.98, .98) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as wav:
        wav.setparams((1 if samples.ndim == 1 else samples.shape[1], 2, RATE, 0, "NONE", "not compressed"))
        wav.writeframes(output.tobytes())


def encode(name, samples, temp, ceiling=.50):
    source = temp / f"{name}.wav"
    wave_dump(source, samples, ceiling)
    for extension, codec, bitrate in [("ogg", "libopus", "50k"), ("m4a", "aac", "58k")]:
        subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
                        "-c:a", codec, "-b:a", bitrate, "-map_metadata", "-1",
                        str(OUT / f"{name}.{extension}")], check=True)
    masters = os.environ.get("TOBI_AUDIO_MASTERS_DIR")
    if masters:
        target = Path(masters)
        try:
            target.mkdir(parents=True, exist_ok=True)
            (target / source.name).write_bytes(source.read_bytes())
        except OSError as error:
            raise RuntimeError(f"Unable to create master {source.name}") from error


if __name__ == "__main__":
    index = {}
    parts = []
    cursor = 0
    for name, data in effects().items():
        index[name] = [cursor / RATE, len(data) / RATE]
        padded = np.pad(data, (0, round(.025 * RATE)))
        cursor += len(padded)
        parts.append(padded)
    (OUT / "effects.json").write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n")
    with tempfile.TemporaryDirectory() as work:
        temp = Path(work)
        effect_master = temp / "effects.wav"
        wave_dump(effect_master, np.concatenate(parts), .70)
        options = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", str(effect_master)]
        subprocess.run(options + ["-ar", "32000", str(OUT / "effects.wav")], check=True)
        subprocess.run(options + ["-c:a", "libopus", "-b:a", "60k", "-map_metadata", "-1",
                                  str(OUT / "effects.ogg")], check=True)
        if masters := os.environ.get("TOBI_AUDIO_MASTERS_DIR"):
            target = Path(masters)
            target.mkdir(parents=True, exist_ok=True)
            (target / effect_master.name).write_bytes(effect_master.read_bytes())
        for name, bpm, bars, stage in [("menu", 82, 12, 0), ("stage-1", 94, 20, 1), ("stage-2", 102, 20, 2), ("stage-3", 88, 20, 3)]:
            encode(name, score(name, bpm, bars, stage), temp)
        base, chase = boss_tracks()
        encode("boss", base, temp)
        encode("boss-intense", chase, temp, .39)
