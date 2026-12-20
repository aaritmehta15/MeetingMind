import { useEffect, useRef, useState } from 'react';
import { Mic, Upload, Square, AudioLines, Download } from 'lucide-react';

export default function Capture({
  guest = false,
  mode,
  file,
  setFile,
  enabled,
  append,
  busy,
  run,
  api,
  setError,
  recording,
  setRecording,
}) {
  const recorder = useRef(null);
  const upload = useRef(null);
  const player = useRef(null);
  const download = useRef(null);
  const [elapsed, setElapsed] = useState(0);
  const [consent, setConsent] = useState(false);
  useEffect(
    () => () =>
      recorder.current?.stream.getTracks().forEach((track) => track.stop()),
    [],
  );
  useEffect(() => {
    if (!recording) return;
    const start = Date.now();
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [recording]);
  useEffect(() => {
    if (!guest || !recording) return;
    const timer = setTimeout(() => {
      if (recorder.current?.state === 'recording') recorder.current.stop();
    }, 58000);
    return () => clearTimeout(timer);
  }, [guest, recording]);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    player.current.src = url;
    download.current.href = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      throw Error(
        'Microphone recording requires a supported browser on HTTPS or localhost.',
      );
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    try {
      const rec = new MediaRecorder(stream, { audioBitsPerSecond: 64000 });
      recorder.current = rec;
      const chunks = [];
      let size = 0;
      rec.ondataavailable = (e) => {
        chunks.push(e.data);
        size += e.data.size;
        if (size >= 79 * 1024 ** 2 && rec.state === 'recording') rec.stop();
      };
      rec.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        if (!size) {
          setError(
            'No audio was captured. Check your microphone and record for at least a second.',
          );
          return;
        }
        setFile(
          new File(
            chunks,
            rec.mimeType.includes('mp4') ? 'meeting.m4a' : 'meeting.webm',
            { type: rec.mimeType },
          ),
        );
      };
      rec.onerror = () =>
        setError('Recording interrupted. Check playback before transcribing.');
      rec.start(1000);
      setElapsed(0);
      setRecording(true);
    } catch (err) {
      stream.getTracks().forEach((track) => track.stop());
      throw err;
    }
  }
  async function transcribe() {
    if (file.size > (guest ? 5 : 80) * 1024 ** 2)
      throw Error(
        guest
          ? 'Choose a file under 5 MiB.'
          : 'Split recordings larger than 80 MiB.',
      );
    const data = await api(guest ? 'guest/audio' : 'audio', file);
    append(data.text);
    setFile(null);
  }
  async function accept(input) {
    if (!input || busy || recording || file) return;
    if (/\.(txt|vtt|srt)$/i.test(input.name)) {
      run('Reading file', async () => {
        if (input.size > 500000) throw Error('Choose a shorter text file.');
        append(await input.text());
      });
    } else if (
      input.type.startsWith('audio/') ||
      /\.(m4a|mp4|mp3|ogg|flac|webm|wav|aac)$/i.test(input.name)
    ) {
      setFile(input);
    } else setError('Choose a recording, TXT, VTT or SRT file.');
  }
  if (mode === 'notes' && !file && !recording) return null;
  return (
    <div className="capture stack">
      {mode === 'upload' && !file && !recording && (
        <>
          <button
            className="dropZone"
            disabled={busy}
            onClick={() => upload.current.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              accept(e.dataTransfer.files[0]);
            }}
          >
            <Upload />
            <strong>Choose a file or drop it here</strong>
            <small>Audio, TXT, VTT or SRT</small>
          </button>
          <input
            ref={upload}
            type="file"
            hidden
            accept="audio/*,.webm,.mp4,.txt,.vtt,.srt"
            onChange={(e) => {
              accept(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </>
      )}
      {(mode === 'record' || file) && (
        <>
          <label className="check">
            <input
              type="checkbox"
              checked={consent}
              disabled={recording || busy}
              onChange={(e) => setConsent(e.target.checked)}
            />
            I have permission to record and process this audio.
          </label>
          {!file &&
            (recording ? (
              <div className="row">
                <span className="pulse" /> Recording
                <button
                  className="stop"
                  onClick={() => recorder.current.stop()}
                >
                  <Square /> Stop &middot; {Math.floor(elapsed / 60)}:
                  {String(elapsed % 60).padStart(2, '0')}
                </button>
              </div>
            ) : (
              <button
                className="primary"
                disabled={busy || !consent}
                onClick={() => run('Opening microphone', start)}
              >
                <Mic /> Record mic
              </button>
            ))}
        </>
      )}
      <p>
        {mode === 'record' ? 'Microphone only. ' : 'Text files open locally. '}
        Audio goes to Groq when you transcribe.{' '}
        {guest ? 'Up to 60 seconds and 5 MiB.' : 'Up to 80 MiB or 2 hours.'}
      </p>
      {!enabled && (
        <p>
          Transcription is unavailable. You can still save audio or import text.
        </p>
      )}
      {file && (
        <>
          <strong>{file.name}</strong>
          <audio controls ref={player} />
          <div className="row">
            <button
              className="primary"
              disabled={busy || !enabled || !consent}
              onClick={() => run('Transcribing audio', transcribe)}
            >
              <AudioLines />
              Transcribe
            </button>
            <a ref={download} download={file.name}>
              <Download />
              Save audio
            </a>
            <button disabled={busy} onClick={() => setFile(null)}>
              Discard audio
            </button>
          </div>
          <p>
            Save a copy before transcribing. Successful transcription clears the
            recording.
          </p>
        </>
      )}
    </div>
  );
}
