export function scoreLevel(score) {
  if (score === null || score === undefined) return 'none';
  if (score >= 7) return 'high';
  if (score >= 5) return 'mid';
  return 'low';
}

export default function ScoreBadge({ score, large }) {
  return (
    <span className={`score ${scoreLevel(score)} ${large ? 'large' : ''}`}>
      {score ?? '–'}
      <small>/10</small>
    </span>
  );
}
