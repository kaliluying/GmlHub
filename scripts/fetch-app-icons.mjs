import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { APP_MANIFEST } from '../src/config/apps.js'

const outputDir = new URL('../src/assets/app-icons/', import.meta.url)

export const detectImageExtension = (buffer) => {
  if (buffer.length < 8) return null
  if (buffer[0] === 0x89 && buffer.toString('ascii', 1, 4) === 'PNG') return 'png'
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg'
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  if (buffer[0] === 0 && buffer[1] === 0 && buffer[2] === 1 && buffer[3] === 0) return 'ico'
  if (buffer.toString('ascii', 0, 3) === 'GIF') return 'gif'
  return null
}

const repoIconUrls = (repoUrl) => {
  const match = repoUrl?.match(/^https:\/\/github\.com\/([^/]+)\/([^/#?]+)/)
  if (!match) return []
  const [, owner, repo] = match
  const base = `https://raw.githubusercontent.com/${owner}/${repo}/HEAD`
  return [
    `${base}/src-tauri/icons/128x128.png`,
    `${base}/apps/desktop/build/icon.png`,
    `${base}/build/icon.png`,
    `${base}/public/favicon.ico`,
    `${base}/public/favicon.png`,
    `${base}/public/logo.png`,
    `${base}/frontend/public/favicon.ico`,
  ]
}

const candidateUrls = (app) => [
  ...repoIconUrls(app.repoUrl),
  `https://${app.domain}/favicon.ico`,
  `https://icons.duckduckgo.com/ip3/${app.domain}.ico`,
  `https://www.google.com/s2/favicons?sz=128&domain=${app.domain}`,
]

const download = async (url) => {
  const response = await fetch(url, {
    redirect: 'follow',
    headers: { 'user-agent': 'GmlHub icon fetcher' },
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const buffer = Buffer.from(await response.arrayBuffer())
  const extension = detectImageExtension(buffer)
  if (!extension) throw new Error('not an image')
  if (buffer.length > 1024 * 1024) throw new Error('image too large')
  return { buffer, extension }
}

const fetchIcon = async (app) => {
  for (const url of candidateUrls(app)) {
    try {
      return await download(url)
    } catch {
      // Try the next icon source.
    }
  }
  return null
}

const removeIcons = async (id) => {
  const existing = await readdir(outputDir).catch(() => [])
  await Promise.all(existing
    .filter(file => file.replace(/\.[^.]+$/, '') === id)
    .map(file => rm(new URL(file, outputDir))))
}

const writeIcon = async (app, buffer, extension) => {
  const existing = await readdir(outputDir).catch(() => [])
  await Promise.all(existing
    .filter(file => file.replace(/\.[^.]+$/, '') === app.id && file !== `${app.id}.${extension}`)
    .map(file => rm(new URL(file, outputDir))))

  await writeFile(new URL(`${app.id}.${extension}`, outputDir), buffer)
}

const main = async () => {
  const requestedIds = process.argv.slice(2)
  const apps = APP_MANIFEST.filter(app => app.launchMode !== 'internal' && app.domain)
    .filter(app => !requestedIds.length || requestedIds.includes(app.id))

  if (!apps.length) {
    console.error('没有匹配的外部项目。')
    process.exitCode = 1
    return
  }

  await mkdir(outputDir, { recursive: true })
  let failed = 0
  for (const app of apps) {
    if (app.autoIcon === false) {
      await removeIcons(app.id)
      console.log(`- ${app.name} (${app.id}) 保留手绘图标`)
      continue
    }

    const icon = await fetchIcon(app)
    if (!icon) {
      await removeIcons(app.id)
      failed += 1
      console.error(`✗ ${app.name} (${app.id}) 没有取到图标`)
      continue
    }

    await writeIcon(app, icon.buffer, icon.extension)
    console.log(`✓ ${app.name} (${app.id}) → ${app.id}.${icon.extension}`)
  }

  if (failed) {
    console.error(`${failed}/${apps.length} 个项目失败；对应应用会使用手绘或通用图标。`)
    process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
