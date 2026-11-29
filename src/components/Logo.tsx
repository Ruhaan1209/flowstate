/** The Flowstate logo — the founder's wordmark artwork, filled solid ice-white. Size it with a width on `className`. */
export function Wordmark({ className = '', as: Tag = 'span' }: { className?: string; as?: 'span' | 'h1' }) {
  return (
    <Tag className={`wordmark-wrap ${className}`}>
      <span className="wordmark" role="img" aria-label="Flowstate" />
    </Tag>
  )
}
