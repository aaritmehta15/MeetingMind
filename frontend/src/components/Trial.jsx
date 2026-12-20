import { LockKeyhole } from 'lucide-react';

export default function GuestLimits() {
  return (
    <div className="guestNote stack compact">
      <h3>
        <LockKeyhole /> Guest workspace
      </h3>
      <p>
        Download your notes before leaving. Guest meetings clear on refresh or
        exit.
      </p>
      <details>
        <summary>Privacy and limits</summary>
        <p>
          Use non-sensitive material. Groq processes submitted audio and AI
          requests. Guests share up to 12 text requests and six recordings
          daily, resetting at midnight UTC. Search and manual tasks stay
          available.
        </p>
      </details>
    </div>
  );
}
