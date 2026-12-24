async function draw(rim: string, center: string, line: string) {
  const [{ Disc, facing }] = await Promise.all([
    import('../disc/disc.ts'),
    document.fonts.load("900 100px 'Archivo Variable'", rim),
  ])
  const gl = document.createElement('canvas')
  const disc = new Disc(gl)
  disc.resize(1400)
  disc.shade(0)
  disc.faces({ rim, center }, { rim, center })
  disc.draw(facing(0.42, 0.16))
  const c = Object.assign(document.createElement('canvas'), { width: 1600, height: 900 })
  const g = c.getContext('2d')!
  g.fillStyle = '#16130a'
  g.fillRect(0, 0, 1600, 900)
  g.drawImage(gl, 560, -250)
  disc.dispose()
  g.fillStyle = '#f7c600'
  g.font = "800 92px 'Archivo Variable'"
  g.fontStretch = 'expanded'
  let x = '',
    y = 170
  for (const w of line.split(' ')) {
    if (g.measureText(`${x} ${w}`).width > 640) {
      g.fillText(x, 80, y)
      y += 94
      x = w
    } else x = x ? `${x} ${w}` : w
  }
  g.fillText(x, 80, y)
  g.font = "700 40px 'Archivo Variable'"
  g.fillText(location.host, 80, 820)
  return new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), 'image/png'))
}

function save(blob: Blob, name: string) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

export async function saveShareImage(ownName: string, session: number, line: string) {
  save(await draw(ownName.split('#')[0].toUpperCase().slice(0, 18), String(session), line), 'denovo.png')
}
