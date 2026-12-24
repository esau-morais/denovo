import { mkdir } from 'node:fs/promises'
import { addressIn } from '../shared/addresses.ts'
import { LANGS, openPage } from './browser.ts'

const page = await openPage()
await page.resize(1440, 900)
await mkdir('public/disc', { recursive: true })
for (const lang of LANGS) {
  await page.go(addressIn(lang, '/'), lang)
  await page.see('delete sessionStorage.disc')
  await page.view.reload()
  await page.until('The picture of the disc', '!!sessionStorage.disc')
  const picture = await page.see<string>(`(async () => {
    const image = Object.assign(new Image(), { src: JSON.parse(sessionStorage.disc).src })
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
    canvas.getContext('2d').drawImage(image, 0, 0)
    return canvas.toDataURL('image/webp', 0.75)
  })()`)
  const file = `public/disc/${lang}.webp`
  await Bun.write(file, Buffer.from(picture.split(',')[1], 'base64'))
  console.log(file, Bun.file(file).size)
}
page.view.close()
