import { Fragment } from 'react'

export const nameParts = (text: string) => text.match(/[^._-]*[._-]+|[^._-]+$/g) ?? [text]

/** A long player name breaks after a dot, an underscore or a hyphen instead of in the middle of a word. */
export const NameWrap = ({ children }: { children: string }) =>
  nameParts(children).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {part}
    </Fragment>
  ))
