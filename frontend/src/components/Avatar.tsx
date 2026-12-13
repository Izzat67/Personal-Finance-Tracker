export function Avatar({
  name,
  picture,
  className,
}: {
  name?: string
  picture?: string
  className: string
}) {
  return picture ? (
    <img
      src={picture}
      alt=""
      referrerPolicy="no-referrer"
      className={`rounded-full ${className}`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`grid place-items-center rounded-full border border-rule bg-sheet font-medium text-blue ${className}`}
    >
      {name?.[0]?.toUpperCase() ?? '?'}
    </span>
  )
}
