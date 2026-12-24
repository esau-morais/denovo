type Name = { name?: string; value?: string }
type Statement = {
  type: string
  source?: unknown
  declaration?: (Name & { id?: Name | null; declarations?: { id: Name }[] }) | null
  specifiers?: { exported: Name }[]
}
type Context = {
  filename: string
  report: (problem: { node: unknown; message: string }) => void
}

function namesIn({ declaration, specifiers = [] }: Statement) {
  const variables = declaration?.declarations?.map((d) => d.id) ?? []
  const names = [declaration, declaration?.id, ...variables, ...specifiers.map((s) => s.exported)]
  return names.map((n) => n?.name ?? n?.value)
}

export default {
  meta: { name: 'denovo' },
  rules: {
    'component-file': {
      create: (context: Context) => ({
        Program(program: { body: Statement[] }) {
          const name = context.filename.split('/').at(-1)?.split('.')[0]
          const exports = program.body.filter((s) => s.type.startsWith('Export') && !s.source)
          if (exports.flatMap(namesIn).includes(name)) return
          context.report({ node: program, message: 'Name this file after the component it exports.' })
        },
      }),
    },
  },
}
