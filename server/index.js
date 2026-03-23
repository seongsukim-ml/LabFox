import fs from 'node:fs'
import path from 'node:path'
import cors from 'cors'
import express from 'express'
import { load } from 'cheerio'

const app = express()
const port = Number(process.env.PORT ?? 8787)
const projectRoot = path.resolve(process.cwd())

app.use(cors())
app.use(express.json({ limit: '10mb' }))

const MAIN_ID_PATTERN = /^(?:arxiv:)?(\d{4}\.\d{4,5}(?:v\d+)?)$/i
const URL_ID_PATTERN =
  /(?:arxiv\.org\/(?:abs|pdf)|ar5iv\.org\/html)\/([^/?#]+(?:\/\d{7}(?:v\d+)?)?)(?:\.pdf)?/i

function toUnixPath(value) {
  return value.replace(/\\/g, '/')
}

function normalizeRelativePath(input) {
  if (typeof input !== 'string') return ''
  return toUnixPath(input).replace(/^\/+/, '')
}

function joinRelativePath(...segments) {
  return segments
    .map((segment) => normalizeRelativePath(segment))
    .filter(Boolean)
    .join('/')
}

function resolveWithinProject(inputPath) {
  const relativeInput = normalizeRelativePath(inputPath)
  const absolutePath = path.resolve(projectRoot, relativeInput)
  const boundary = projectRoot.endsWith(path.sep) ? projectRoot : `${projectRoot}${path.sep}`

  if (absolutePath !== projectRoot && !absolutePath.startsWith(boundary)) {
    throw new Error('Paths outside the project root are not allowed.')
  }

  const relativePath = toUnixPath(path.relative(projectRoot, absolutePath))
  return {
    absolutePath,
    relativePath: relativePath === '' ? '' : relativePath,
  }
}

function isProbablyBinary(buffer) {
  if (!buffer.length) return false
  const sampleLength = Math.min(buffer.length, 8000)
  let suspicious = 0

  for (let index = 0; index < sampleLength; index += 1) {
    const byte = buffer[index]
    if (byte === 0) return true
    if (byte < 9 || (byte > 13 && byte < 32)) suspicious += 1
  }

  return suspicious / sampleLength > 0.3
}

function extractArxivId(input) {
  if (typeof input !== 'string') return null

  const trimmed = input.trim()
  if (!trimmed) return null

  const directMatch = trimmed.match(MAIN_ID_PATTERN)
  if (directMatch) return directMatch[1]

  const urlMatch = trimmed.match(URL_ID_PATTERN)
  if (!urlMatch) return null

  return urlMatch[1]
}

function cleanCell(value) {
  return value.replace(/\s+/g, ' ').replace(/\[[^\]]*]/g, '').trim()
}

function parseNumber(value) {
  if (!value) return null
  const candidate = value
    .replace(/,/g, '')
    .replace(/[%$]/g, '')
    .replace(/[()]/g, '')
    .match(/-?\d+(?:\.\d+)?/)

  if (!candidate) return null
  const numeric = Number(candidate[0])
  return Number.isFinite(numeric) ? numeric : null
}

function parseTitleFromAtom(xml) {
  const matches = [...xml.matchAll(/<title>([\s\S]*?)<\/title>/gi)]
  if (matches.length < 2) return null
  return cleanCell(matches[1][1])
}

async function fetchArxivTitle(arxivId) {
  const url = `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`
  const response = await fetch(url, {
    headers: {
      'user-agent': 'LabFox/0.1',
    },
  })

  if (!response.ok) return null

  const xml = await response.text()
  return parseTitleFromAtom(xml)
}

function extractTableEntries(html) {
  const $ = load(html)
  const entries = []

  $('table').each((_, tableElement) => {
    const rows = []
    $(tableElement)
      .find('tr')
      .each((__, rowElement) => {
        const row = []
        $(rowElement)
          .find('th, td')
          .each((___, cellElement) => {
            row.push(cleanCell($(cellElement).text()))
          })

        if (row.some((cell) => cell.length > 0)) {
          rows.push(row)
        }
      })

    if (rows.length < 2) return

    const caption =
      cleanCell($(tableElement).find('caption').first().text()) ||
      cleanCell($(tableElement).closest('figure').find('figcaption').first().text())

    const colCount = rows.reduce((max, row) => Math.max(max, row.length), 0)
    const numericCells = rows.flat().filter((cell) => parseNumber(cell) !== null).length
    const numericDensity = numericCells / Math.max(rows.length * colCount, 1)
    const score =
      numericCells * 2 + rows.length + (caption ? 3 : 0) + (colCount >= 3 ? 2 : 0) + numericDensity * 8

    entries.push({
      rows,
      caption,
      score,
    })
  })

  return entries
}

function selectMainTable(entries) {
  if (!entries.length) return null
  return [...entries].sort((a, b) => b.score - a.score)[0]
}

function tableToBars(rows) {
  const colCount = rows.reduce((max, row) => Math.max(max, row.length), 0)
  if (colCount < 2) {
    throw new Error('The table does not have enough columns.')
  }

  const firstRow = rows[0] ?? []
  const firstRowNumericRatio =
    firstRow.filter((cell) => parseNumber(cell) !== null).length / Math.max(firstRow.length, 1)
  const hasHeader = firstRowNumericRatio < 0.5
  const header = hasHeader
    ? firstRow
    : Array.from({ length: colCount }, (_, index) => `Column ${index + 1}`)
  const dataRows = hasHeader ? rows.slice(1) : rows

  if (!dataRows.length) {
    throw new Error('No data rows were found in the selected table.')
  }

  const colStats = Array.from({ length: colCount }, (_, colIndex) => {
    let numericCount = 0
    let textCount = 0

    dataRows.forEach((row) => {
      const cell = row[colIndex] ?? ''
      if (!cell) return
      if (parseNumber(cell) !== null) {
        numericCount += 1
      } else {
        textCount += 1
      }
    })

    return {
      colIndex,
      numericCount,
      textCount,
    }
  })

  const labelCol =
    colStats.sort((a, b) => b.textCount - a.textCount)[0]?.colIndex ?? 0
  const valueCol = colStats
    .filter((stat) => stat.colIndex !== labelCol)
    .sort((a, b) => b.numericCount - a.numericCount)[0]?.colIndex

  if (valueCol === undefined) {
    throw new Error('A numeric value column could not be inferred.')
  }

  const candidates = dataRows
    .map((row, rowIndex) => {
      const value = parseNumber(row[valueCol] ?? '')
      if (value === null) return null

      const primaryLabel = cleanCell(row[labelCol] ?? '')
      const fallbackLabel =
        row
          .filter((cell, cellIndex) => cellIndex !== valueCol)
          .map((cell) => cleanCell(cell))
          .find((cell) => cell && parseNumber(cell) === null) ?? ''

      const chosenLabel =
        primaryLabel && parseNumber(primaryLabel) === null
          ? primaryLabel
          : fallbackLabel || `Row ${rowIndex + 1}`

      return {
        rowIndex,
        label: chosenLabel.length > 28 ? `${chosenLabel.slice(0, 28)}...` : chosenLabel,
        value,
      }
    })
    .filter(Boolean)

  if (candidates.length < 2) {
    throw new Error('Not enough numeric rows were found to build a bar chart.')
  }

  const bars = [...candidates]
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)
    .sort((a, b) => a.rowIndex - b.rowIndex)
    .map((item) => ({
      label: item.label,
      value: item.value,
    }))

  return {
    bars,
    labelColumn: cleanCell(header[labelCol] ?? `Column ${labelCol + 1}`),
    valueColumn: cleanCell(header[valueCol] ?? `Column ${valueCol + 1}`),
  }
}

const WORKSPACE_DIR = path.join(projectRoot, 'workspace')
const WORKSPACE_TYPES = ['projects', 'meetings']

function ensureWorkspaceDirs() {
  if (!fs.existsSync(WORKSPACE_DIR)) {
    fs.mkdirSync(WORKSPACE_DIR)
  }
  for (const type of WORKSPACE_TYPES) {
    const dir = path.join(WORKSPACE_DIR, type)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir)
    }
  }
}

ensureWorkspaceDirs()

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

app.get('/api/workspace/list', async (request, response) => {
  try {
    const type = typeof request.query.type === 'string' ? request.query.type : ''
    if (!WORKSPACE_TYPES.includes(type)) {
      return response.status(400).json({
        error: `Invalid type. Must be one of: ${WORKSPACE_TYPES.join(', ')}`,
      })
    }

    const dir = path.join(WORKSPACE_DIR, type)
    const entries = await fs.promises.readdir(dir, { withFileTypes: true })
    const folders = []

    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const stat = await fs.promises.stat(path.join(dir, entry.name))
      folders.push({
        name: entry.name,
        path: `workspace/${type}/${entry.name}`,
        createdAt: stat.birthtime.toISOString(),
        modifiedAt: stat.mtime.toISOString(),
      })
    }

    folders.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt))

    return response.json({ type, folders })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return response.status(500).json({ error: message })
  }
})

app.post('/api/workspace/create', async (request, response) => {
  try {
    const type = typeof request.body?.type === 'string' ? request.body.type : ''
    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''

    if (!WORKSPACE_TYPES.includes(type)) {
      return response.status(400).json({
        error: `Invalid type. Must be one of: ${WORKSPACE_TYPES.join(', ')}`,
      })
    }

    if (!name || /[/\\<>:"|?*]/.test(name)) {
      return response.status(400).json({
        error: 'Invalid folder name.',
      })
    }

    const dir = path.join(WORKSPACE_DIR, type, name)

    if (fs.existsSync(dir)) {
      return response.status(409).json({
        error: 'A folder with this name already exists.',
      })
    }

    await fs.promises.mkdir(dir, { recursive: true })
    const stat = await fs.promises.stat(dir)

    return response.json({
      name,
      path: `workspace/${type}/${name}`,
      createdAt: stat.birthtime.toISOString(),
      modifiedAt: stat.mtime.toISOString(),
      created: true,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return response.status(500).json({ error: message })
  }
})

app.get('/api/fs/list', async (request, response) => {
  try {
    const dir = typeof request.query.dir === 'string' ? request.query.dir : ''
    const { absolutePath, relativePath } = resolveWithinProject(dir)
    const stat = await fs.promises.stat(absolutePath)

    if (!stat.isDirectory()) {
      return response.status(400).json({
        error: 'The requested path is not a directory.',
      })
    }

    const entries = await fs.promises.readdir(absolutePath, { withFileTypes: true })

    const items = await Promise.all(
      entries.map(async (entry) => {
        const entryRelativePath = joinRelativePath(relativePath, entry.name)
        const entryAbsolutePath = path.join(absolutePath, entry.name)
        const entryStat = await fs.promises.stat(entryAbsolutePath)
        return {
          name: entry.name,
          path: entryRelativePath,
          type: entry.isDirectory() ? 'directory' : 'file',
          size: entryStat.size,
          modifiedAt: entryStat.mtime.toISOString(),
        }
      }),
    )

    items.sort((left, right) => {
      if (left.type !== right.type) {
        return left.type === 'directory' ? -1 : 1
      }
      return left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: 'base' })
    })

    return response.json({
      dir: relativePath,
      entries: items,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return response.status(400).json({
      error: message,
    })
  }
})

app.get('/api/fs/file', async (request, response) => {
  try {
    const filePath = typeof request.query.path === 'string' ? request.query.path : ''
    if (!filePath) {
      return response.status(400).json({
        error: 'A file path is required.',
      })
    }

    const { absolutePath, relativePath } = resolveWithinProject(filePath)
    const stat = await fs.promises.stat(absolutePath)

    if (!stat.isFile()) {
      return response.status(400).json({
        error: 'The requested path is not a file.',
      })
    }

    const contentBuffer = await fs.promises.readFile(absolutePath)
    if (isProbablyBinary(contentBuffer)) {
      return response.status(415).json({
        error: 'Binary files cannot be edited in the viewer.',
      })
    }

    return response.json({
      path: relativePath,
      content: contentBuffer.toString('utf8'),
      size: stat.size,
      modifiedAt: stat.mtime.toISOString(),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return response.status(400).json({
      error: message,
    })
  }
})

app.put('/api/fs/file', async (request, response) => {
  try {
    const filePath = typeof request.body?.path === 'string' ? request.body.path : ''
    const content = request.body?.content

    if (!filePath || typeof content !== 'string') {
      return response.status(400).json({
        error: 'Both path and content must be provided as strings.',
      })
    }

    const { absolutePath, relativePath } = resolveWithinProject(filePath)
    const stat = await fs.promises.stat(absolutePath)

    if (!stat.isFile()) {
      return response.status(400).json({
        error: 'The requested path is not a file.',
      })
    }

    await fs.promises.writeFile(absolutePath, content, 'utf8')
    const updatedStat = await fs.promises.stat(absolutePath)

    return response.json({
      path: relativePath,
      size: updatedStat.size,
      modifiedAt: updatedStat.mtime.toISOString(),
      saved: true,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return response.status(400).json({
      error: message,
    })
  }
})

app.post('/api/arxiv/extract', async (request, response) => {
  try {
    const arxivId = extractArxivId(request.body?.url)
    if (!arxivId) {
      return response.status(400).json({
        error: 'Invalid arXiv URL or ID.',
      })
    }

    const ar5ivUrl = `https://ar5iv.org/html/${arxivId}`
    const ar5ivResponse = await fetch(ar5ivUrl, {
      headers: {
        'user-agent': 'LabFox/0.1',
      },
    })

    if (!ar5ivResponse.ok) {
      return response.status(502).json({
        error: 'Failed to fetch the paper HTML from ar5iv.',
      })
    }

    const html = await ar5ivResponse.text()
    const tableEntries = extractTableEntries(html)
    const mainTable = selectMainTable(tableEntries)

    if (!mainTable) {
      return response.status(404).json({
        error: 'Could not find a main numeric table. Please add a bar chart manually.',
      })
    }

    const chart = tableToBars(mainTable.rows)
    const paperTitle = await fetchArxivTitle(arxivId)

    return response.json({
      arxivId,
      paperTitle: paperTitle ?? `arXiv:${arxivId}`,
      sourceUrl: ar5ivUrl,
      tableCaption: mainTable.caption || 'Main numeric table',
      bars: chart.bars,
      inferredColumns: {
        label: chart.labelColumn || '(inferred label)',
        value: chart.valueColumn || '(inferred value)',
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return response.status(500).json({
      error: message,
    })
  }
})

app.use(
  '/project-files',
  express.static(projectRoot, {
    setHeaders: (response) => {
      response.setHeader('Cache-Control', 'no-store')
    },
  }),
)

const distPath = path.resolve(process.cwd(), 'dist')
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath))
  app.use((request, response, next) => {
    if (request.path.startsWith('/api/') || request.path.startsWith('/project-files/')) {
      return next()
    }
    return response.sendFile(path.join(distPath, 'index.html'))
  })
}

app.listen(port, () => {
  console.log(`LabFox API is running on http://localhost:${port}`)
})
