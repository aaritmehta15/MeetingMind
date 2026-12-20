"""Bounded audio decoding and timestamped transcription. No permanent audio storage."""
import os
import wave
from guest import reserve
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import BoundedSemaphore

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from imageio_ffmpeg import get_ffmpeg_exe

from auth import get_current_user

router = APIRouter()
slots = BoundedSemaphore(2)
MAX_BYTES = 80 * 1024**2
CHUNK = 600


def transcribe(path: Path, guest=False):
    from groq import Groq, RateLimitError
    try:
        # Restrict demuxers to media containers. Decode one extra second to detect overflow.
        subprocess.run([
            get_ffmpeg_exe(), "-nostdin", "-v", "error", "-xerror",
            "-protocol_whitelist", "file", "-format_whitelist",
            "wav,mp3,flac,ogg,matroska,webm,mov,mp4,m4a,3gp,3g2,mj2,aac",
            "-threads", "1", "-i", str(path), "-map", "0:a:0", "-t", "61" if guest else "7201",
            "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le",
            "-f", "segment", "-segment_time", str(CHUNK), "-reset_timestamps", "1",
            str(path.parent / "%03d.wav")
        ], check=True, timeout=100, stderr=subprocess.DEVNULL)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
        raise HTTPException(422, "Cannot decode audio. Try a WAV, MP3, M4A or WebM recording.")
    files = sorted(path.parent.glob("*.wav"))
    if len(files) > 12:
        raise HTTPException(413, "Split recordings longer than two hours.")
    if guest:
        if len(files) != 1:
            raise HTTPException(422, "Choose a short audio file.")
        with wave.open(str(files[0])) as wav:
            if wav.getnframes() > 60 * wav.getframerate():
                raise HTTPException(413, "Guest recordings must be 60 seconds or shorter.")
        reserve("audio")
    client = Groq(timeout=100, max_retries=0 if guest else 1)
    lines = []
    for i, file in enumerate(files):
        try:
            with file.open("rb") as audio:
                result = client.audio.transcriptions.create(
                    file=(file.name, audio, "audio/wav"), model="whisper-large-v3-turbo",
                    response_format="verbose_json", temperature=0,
                )
        except RateLimitError:
            raise HTTPException(429, "Speech quota reached. Retry later or paste a transcript.")
        except Exception:
            raise HTTPException(502, "Speech service unavailable. Check Groq configuration and retry.")
        for segment in result.segments or []:
            data = segment if isinstance(segment, dict) else segment.model_dump()
            text = data["text"].strip()
            if text and data.get("no_speech_prob", 0) < 0.8:
                seconds = int(data["start"]) + CHUNK * i
                lines.append(f"[{seconds // 60:02}:{seconds % 60:02}] {text}")
    if not lines:
        raise HTTPException(422, "No clear speech detected.")
    return {"text": "\n".join(lines), "parts": len(files)}


@router.post("/api/audio")
async def audio_upload(request: Request, user=Depends(get_current_user)):
    return await receive_audio(request, guest=False)


@router.post("/api/guest/audio")
async def guest_audio(request: Request):
    return await receive_audio(request, guest=True)


async def receive_audio(request: Request, *, guest: bool):
    max_bytes = 5 * 1024**2 if guest else MAX_BYTES
    if not os.getenv("GROQ_API_KEY"):
        raise HTTPException(503, "Set GROQ_API_KEY to enable transcription.")
    if not slots.acquire(blocking=False):
        raise HTTPException(429, "Transcription is busy. Retry shortly.")
    try:
        with TemporaryDirectory() as folder:
            path = Path(folder) / "input"
            with path.open("wb") as stream:
                async for chunk in request.stream():
                    if stream.tell() + len(chunk) > max_bytes:
                        raise HTTPException(413, "Recording exceeds the upload limit.")
                    stream.write(chunk)
            return await run_in_threadpool(transcribe, path, guest)
    finally:
        slots.release()
