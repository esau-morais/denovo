import { Children, type ReactNode } from 'react'

/** One row, or one column when it does not fit. In the column the last button shares its line with the menu. */
export function Actions({ children, more }: { children: ReactNode; more: ReactNode }) {
  return (
    <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-3 [&_.btn]:px-3! [&_.btn]:text-base! @[560px]:flex @[560px]:[&_.btn]:px-5!">
      {Children.toArray(children).map((button, i, all) => (
        <div
          key={i}
          className={i < all.length - 1 ? 'col-span-2 grid min-w-0 @[560px]:shrink-0' : 'grid min-w-0'}
        >
          {button}
        </div>
      ))}
      {more}
    </div>
  )
}
