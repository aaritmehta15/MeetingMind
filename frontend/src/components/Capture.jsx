import { useEffect, useRef, useState } from 'react';
import { Mic, Upload, Square, AudioLines, Download } from 'lucide-react';

export default function Capture({
  guest = false,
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
          setError('No audio was captured. Check your microphone and record for at least a second.');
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
  return (
    <div className="capture stack">
      <div className="row">
        {recording ? (
          <button className="stop" onClick={() => recorder.current.stop()}>
            <Square /> Stop · {Math.floor(elapsed / 60)}:
            {String(elapsed % 60).padStart(2, '0')}
          </button>
        ) : (
          <button
            className="outline"
            disabled={busy || !!file || !consent}
            onClick={() => run('Opening microphone', start)}
          >
            <Mic />
            Record mic
          </button>
        )}
        {!file && !recording && (
          <>
            <button
              className="outline"
              disabled={busy}
              onClick={() => upload.current.click()}
            >
              <Upload />
              Import file
            </button>
            <input
              ref={upload}
              hidden
              type="file"
              disabled={busy}
              accept="audio/*,.webm,.mp4,.txt,.vtt,.srt"
              onChange={(e) => {
                const input = e.target.files[0];
                e.target.value = '';
                if (!input) return;
                if (/\.(txt|vtt|srt)$/i.test(input.name)) {
                  run('Reading file', async () => {
                    if (input.size > 500000)
                      throw Error('Choose a shorter text file.');
                    append(await input.text());
                  });
                } else setFile(input);
              }}
            />
          </>
        )}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={consent}
          disabled={recording || busy}
          onChange={(e) => setConsent(e.target.checked)}
        />
        I have permission to record and process this audio.
      </label>
      <p>
        Mic input only. Audio goes to Groq Whisper when you transcribe.{' '}
        {guest ? 'Up to 60 seconds and 5 MiB.' : 'Up to 80 MiB or 2 hours.'}{' '}
        Text, VTT and SRT files open locally.
      </p>
      {!enabled && (
        <p>
          Transcription is unavailable. You can still save audio or import text.
        </p>
      )}
      {file && (
        <>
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
