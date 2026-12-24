interface Props {
  enabled: boolean;
  status: string;
  toggle: () => void;
  ask: (question: string) => void;
}
export function LiveTutorControls({ enabled, status, toggle, ask }: Props) {
  return (
    <div className="live-tutor">
      <label>
        <input type="checkbox" checked={enabled} onChange={toggle} /> Ask Groq
        about this step
      </label>
      {enabled && (
        <div className="ask-chips">
          <button
            type="button"
            className="btn btn--chip"
            onClick={() => ask('Give me one hint about this step.')}
          >
            One hint
          </button>
          <button
            type="button"
            className="btn btn--chip"
            onClick={() => ask('Explain this step using a different analogy.')}
          >
            Use an analogy
          </button>
        </div>
      )}
      <span role="status">{status}</span>
    </div>
  );
}
