import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import cors from 'cors'
import express from 'express'
import multer from 'multer'
import { load } from 'cheerio'

const app = express()
const port = Number(process.env.PORT ?? 8787)
const projectRoot = path.resolve(process.cwd())
const dataDir = path.join(projectRoot, 'data', 'projects')
const mediaDir = path.join(projectRoot, 'data', 'media')
const papersDir = path.join(projectRoot, 'data', 'papers')

app.use(cors())
app.use(express.json({ limit: '10mb' }))

// Ensure data directories exist
fs.mkdirSync(dataDir, { recursive: true })
fs.mkdirSync(mediaDir, { recursive: true })
fs.mkdirSync(papersDir, { recursive: true })

// Multer config for image uploads
const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml']
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB

const upload = multer({
  storage: multer.diskStorage({
    destination(req, _file, cb) {
      const projectMediaDir = path.join(mediaDir, req.params.id)
      fs.mkdirSync(projectMediaDir, { recursive: true })
      cb(null, projectMediaDir)
    },
    filename(_req, file, cb) {
      const ext = path.extname(file.originalname)
      const name = `${crypto.randomUUID()}${ext}`
      cb(null, name)
    },
  }),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter(_req, file, cb) {
    if (ALLOWED_MIME.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('Only image files (PNG, JPEG, GIF, WebP, SVG) are allowed.'))
    }
  },
})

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

async function fetchArxivTitle(arxivId) {
  const meta = await fetchArxivMetadata(arxivId)
  return meta ? meta.title : null
}

async function fetchArxivMetadata(arxivId) {
  const url = `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`
  const response = await fetch(url, {
    headers: { 'user-agent': 'LabFox/0.1' },
  })

  if (!response.ok) return null

  const xml = await response.text()
  const $ = load(xml, { xml: true })
  const entry = $('entry').first()
  if (!entry.length) return null

  const title = cleanCell(entry.find('title').first().text())
  if (!title) return null

  const authors = []
  entry.find('author name').each((_, el) => {
    authors.push($(el).text().trim())
  })

  const categories = []
  entry.find('category').each((_, el) => {
    const term = $(el).attr('term')
    if (term) categories.push(term)
  })

  return {
    title,
    authors,
    abstract: cleanCell(entry.find('summary').first().text()),
    publishedDate: entry.find('published').first().text().trim() || null,
    updatedDate: entry.find('updated').first().text().trim() || null,
    categories,
    doi: entry.find('arxiv\\:doi, doi').text().trim() || null,
    pdfUrl: `https://arxiv.org/pdf/${arxivId}`,
  }
}

// --- Paper storage helpers ---

const papersIndexPath = path.join(papersDir, '_index.json')

function readPapersIndex() {
  if (!fs.existsSync(papersIndexPath)) return []
  return JSON.parse(fs.readFileSync(papersIndexPath, 'utf8'))
}

function writePapersIndex(index) {
  fs.writeFileSync(papersIndexPath, JSON.stringify(index, null, 2), 'utf8')
}

function readPaper(id) {
  const filePath = path.join(papersDir, `${id.replace(/\//g, '_')}.json`)
  if (!fs.existsSync(filePath)) return null
  return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

function writePaper(paper) {
  const filePath = path.join(papersDir, `${paper.id.replace(/\//g, '_')}.json`)
  fs.writeFileSync(filePath, JSON.stringify(paper, null, 2), 'utf8')

  // Update index
  const index = readPapersIndex()
  const existing = index.findIndex((p) => p.id === paper.id)
  const entry = {
    id: paper.id,
    title: paper.title,
    authors: paper.authors,
    tags: paper.tags,
    readStatus: paper.readStatus,
    rating: paper.rating,
    categories: paper.categories,
    publishedDate: paper.publishedDate,
    createdAt: paper.createdAt,
    updatedAt: paper.updatedAt,
  }
  if (existing >= 0) {
    index[existing] = entry
  } else {
    index.push(entry)
  }
  writePapersIndex(index)
}

function deletePaperFile(id) {
  const filePath = path.join(papersDir, `${id.replace(/\//g, '_')}.json`)
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath)

  const index = readPapersIndex()
  const filtered = index.filter((p) => p.id !== id)
  writePapersIndex(filtered)
}

async function findOrCreatePaper(arxivId) {
  const existing = readPaper(arxivId)
  if (existing) return existing

  const meta = await fetchArxivMetadata(arxivId)
  const now = new Date().toISOString()

  const paper = {
    id: arxivId,
    title: meta?.title ?? `arXiv:${arxivId}`,
    authors: meta?.authors ?? [],
    abstract: meta?.abstract ?? '',
    publishedDate: meta?.publishedDate ?? null,
    updatedDate: meta?.updatedDate ?? null,
    categories: meta?.categories ?? [],
    doi: meta?.doi ?? null,
    pdfUrl: meta?.pdfUrl ?? `https://arxiv.org/pdf/${arxivId}`,
    extraction: null,
    tags: [],
    notes: '',
    rating: null,
    readStatus: 'unread',
    references: [],
    createdAt: now,
    updatedAt: now,
  }

  writePaper(paper)
  return paper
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

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

// --- Projects CRUD ---

function readProject(id) {
  const filePath = path.join(dataDir, `${id}.json`)
  const raw = fs.readFileSync(filePath, 'utf8')
  return JSON.parse(raw)
}

function writeProject(project) {
  const filePath = path.join(dataDir, `${project.id}.json`)
  fs.writeFileSync(filePath, JSON.stringify(project, null, 2), 'utf8')
}

function listProjects() {
  const files = fs.readdirSync(dataDir).filter((f) => f.endsWith('.json'))
  return files.map((f) => {
    const raw = fs.readFileSync(path.join(dataDir, f), 'utf8')
    return JSON.parse(raw)
  })
}

app.get('/api/projects', (_request, response) => {
  try {
    const projects = listProjects()
    projects.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    return response.json({ projects })
  } catch (error) {
    return response.status(500).json({ error: error.message })
  }
})

app.post('/api/projects', (request, response) => {
  try {
    const { title, description } = request.body
    if (!title || typeof title !== 'string') {
      return response.status(400).json({ error: 'Title is required.' })
    }

    const now = new Date().toISOString()
    const project = {
      id: crypto.randomUUID(),
      title: title.trim(),
      description: (description || '').trim(),
      status: 'active',
      meetings: [],
      slides: [],
      createdAt: now,
      updatedAt: now,
    }

    writeProject(project)
    return response.status(201).json(project)
  } catch (error) {
    return response.status(500).json({ error: error.message })
  }
})

app.get('/api/projects/:id', (request, response) => {
  try {
    const project = readProject(request.params.id)
    return response.json(project)
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

app.put('/api/projects/:id', (request, response) => {
  try {
    const project = readProject(request.params.id)
    const { title, description, status, slides } = request.body

    if (title !== undefined) project.title = title.trim()
    if (description !== undefined) project.description = description.trim()
    if (status !== undefined) project.status = status
    if (slides !== undefined) project.slides = slides
    if (!project.meetings) project.meetings = []
    project.updatedAt = new Date().toISOString()

    writeProject(project)
    return response.json(project)
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

app.delete('/api/projects/:id', (request, response) => {
  try {
    const filePath = path.join(dataDir, `${request.params.id}.json`)
    fs.unlinkSync(filePath)
    return response.json({ deleted: true })
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

// --- Slides CRUD ---

const DEFAULT_SLIDE_HTML = `<div class="slide">
  <h1>Untitled Slide</h1>
  <div class="slide-body">
    <p>Content goes here</p>
  </div>
</div>`

app.post('/api/projects/:id/slides', (request, response) => {
  try {
    const project = readProject(request.params.id)
    const { title, htmlContent, insertAfter } = request.body

    const now = new Date().toISOString()
    const slide = {
      id: crypto.randomUUID(),
      order: project.slides.length,
      title: (title || 'Untitled Slide').trim(),
      htmlContent: htmlContent || DEFAULT_SLIDE_HTML,
      speakerNotes: '',
      annotations: [],
      media: [],
      arxivChart: null,
      createdAt: now,
      updatedAt: now,
    }

    if (insertAfter !== undefined) {
      const afterIndex = project.slides.findIndex((s) => s.id === insertAfter)
      const insertIndex = afterIndex >= 0 ? afterIndex + 1 : project.slides.length
      project.slides.splice(insertIndex, 0, slide)
    } else {
      project.slides.push(slide)
    }

    project.slides.forEach((s, i) => { s.order = i })
    project.updatedAt = now
    writeProject(project)

    return response.status(201).json(slide)
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

app.put('/api/projects/:id/slides/:slideId', (request, response) => {
  try {
    const project = readProject(request.params.id)
    const slide = project.slides.find((s) => s.id === request.params.slideId)
    if (!slide) {
      return response.status(404).json({ error: 'Slide not found.' })
    }

    const { title, htmlContent, speakerNotes, annotations, arxivChart } = request.body

    if (title !== undefined) slide.title = title.trim()
    if (htmlContent !== undefined) slide.htmlContent = htmlContent
    if (speakerNotes !== undefined) slide.speakerNotes = speakerNotes
    if (annotations !== undefined) slide.annotations = annotations
    if (arxivChart !== undefined) slide.arxivChart = arxivChart
    slide.updatedAt = new Date().toISOString()
    project.updatedAt = slide.updatedAt

    writeProject(project)
    return response.json(slide)
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

app.delete('/api/projects/:id/slides/:slideId', (request, response) => {
  try {
    const project = readProject(request.params.id)
    const index = project.slides.findIndex((s) => s.id === request.params.slideId)
    if (index < 0) {
      return response.status(404).json({ error: 'Slide not found.' })
    }

    project.slides.splice(index, 1)
    project.slides.forEach((s, i) => { s.order = i })
    project.updatedAt = new Date().toISOString()

    writeProject(project)
    return response.json({ deleted: true })
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

app.put('/api/projects/:id/slides/reorder', (request, response) => {
  try {
    const project = readProject(request.params.id)
    const { slideIds } = request.body

    if (!Array.isArray(slideIds)) {
      return response.status(400).json({ error: 'slideIds array is required.' })
    }

    const reordered = []
    for (const id of slideIds) {
      const slide = project.slides.find((s) => s.id === id)
      if (!slide) {
        return response.status(400).json({ error: `Slide ${id} not found.` })
      }
      reordered.push(slide)
    }

    reordered.forEach((s, i) => { s.order = i })
    project.slides = reordered
    project.updatedAt = new Date().toISOString()

    writeProject(project)
    return response.json({ slides: project.slides })
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

// --- Meetings CRUD ---

app.post('/api/projects/:id/meetings', (request, response) => {
  try {
    const project = readProject(request.params.id)
    if (!project.meetings) project.meetings = []
    const { title, date, venue } = request.body
    if (!title || typeof title !== 'string') {
      return response.status(400).json({ error: 'Title is required.' })
    }

    const now = new Date().toISOString()
    const meeting = {
      id: crypto.randomUUID(),
      title: title.trim(),
      date: date || now.split('T')[0],
      venue: (venue || '').trim(),
      slides: [],
      createdAt: now,
      updatedAt: now,
    }

    project.meetings.push(meeting)
    project.updatedAt = now
    writeProject(project)
    return response.status(201).json(meeting)
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

app.put('/api/projects/:id/meetings/:mid', (request, response) => {
  try {
    const project = readProject(request.params.id)
    const meeting = (project.meetings || []).find((m) => m.id === request.params.mid)
    if (!meeting) {
      return response.status(404).json({ error: 'Meeting not found.' })
    }

    const { title, date, venue } = request.body
    if (title !== undefined) meeting.title = title.trim()
    if (date !== undefined) meeting.date = date
    if (venue !== undefined) meeting.venue = (venue || '').trim()
    meeting.updatedAt = new Date().toISOString()
    project.updatedAt = meeting.updatedAt

    writeProject(project)
    return response.json(meeting)
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

app.delete('/api/projects/:id/meetings/:mid', (request, response) => {
  try {
    const project = readProject(request.params.id)
    const idx = (project.meetings || []).findIndex((m) => m.id === request.params.mid)
    if (idx < 0) {
      return response.status(404).json({ error: 'Meeting not found.' })
    }

    project.meetings.splice(idx, 1)
    project.updatedAt = new Date().toISOString()
    writeProject(project)
    return response.json({ deleted: true })
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

// --- Meeting Slides CRUD ---

app.post('/api/projects/:id/meetings/:mid/slides', (request, response) => {
  try {
    const project = readProject(request.params.id)
    const meeting = (project.meetings || []).find((m) => m.id === request.params.mid)
    if (!meeting) {
      return response.status(404).json({ error: 'Meeting not found.' })
    }

    const { title, htmlContent } = request.body
    const now = new Date().toISOString()
    const slide = {
      id: crypto.randomUUID(),
      order: meeting.slides.length,
      title: (title || 'Untitled Slide').trim(),
      htmlContent: htmlContent || DEFAULT_SLIDE_HTML,
      speakerNotes: '',
      annotations: [],
      media: [],
      arxivChart: null,
      createdAt: now,
      updatedAt: now,
    }

    meeting.slides.push(slide)
    meeting.slides.forEach((s, i) => { s.order = i })
    meeting.updatedAt = now
    project.updatedAt = now
    writeProject(project)
    return response.status(201).json(slide)
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

app.put('/api/projects/:id/meetings/:mid/slides/:sid', (request, response) => {
  try {
    const project = readProject(request.params.id)
    const meeting = (project.meetings || []).find((m) => m.id === request.params.mid)
    if (!meeting) {
      return response.status(404).json({ error: 'Meeting not found.' })
    }
    const slide = meeting.slides.find((s) => s.id === request.params.sid)
    if (!slide) {
      return response.status(404).json({ error: 'Slide not found.' })
    }

    const { title, htmlContent, speakerNotes, annotations, arxivChart } = request.body
    if (title !== undefined) slide.title = title.trim()
    if (htmlContent !== undefined) slide.htmlContent = htmlContent
    if (speakerNotes !== undefined) slide.speakerNotes = speakerNotes
    if (annotations !== undefined) slide.annotations = annotations
    if (arxivChart !== undefined) slide.arxivChart = arxivChart
    slide.updatedAt = new Date().toISOString()
    meeting.updatedAt = slide.updatedAt
    project.updatedAt = slide.updatedAt

    writeProject(project)
    return response.json(slide)
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

app.delete('/api/projects/:id/meetings/:mid/slides/:sid', (request, response) => {
  try {
    const project = readProject(request.params.id)
    const meeting = (project.meetings || []).find((m) => m.id === request.params.mid)
    if (!meeting) {
      return response.status(404).json({ error: 'Meeting not found.' })
    }
    const idx = meeting.slides.findIndex((s) => s.id === request.params.sid)
    if (idx < 0) {
      return response.status(404).json({ error: 'Slide not found.' })
    }

    meeting.slides.splice(idx, 1)
    meeting.slides.forEach((s, i) => { s.order = i })
    meeting.updatedAt = new Date().toISOString()
    project.updatedAt = meeting.updatedAt
    writeProject(project)
    return response.json({ deleted: true })
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

// --- Papers CRUD ---

app.get('/api/papers', (request, response) => {
  try {
    let index = readPapersIndex()
    const { q, tag, status, category, sort, order, limit, offset } = request.query

    // Filter
    if (q) {
      const query = q.toLowerCase()
      index = index.filter((p) =>
        p.title.toLowerCase().includes(query) ||
        (p.authors || []).some((a) => a.toLowerCase().includes(query))
      )
    }
    if (tag) {
      const tags = Array.isArray(tag) ? tag : [tag]
      index = index.filter((p) => tags.some((t) => (p.tags || []).includes(t)))
    }
    if (status) {
      index = index.filter((p) => p.readStatus === status)
    }
    if (category) {
      index = index.filter((p) => (p.categories || []).includes(category))
    }

    // Sort
    const sortField = sort || 'createdAt'
    const sortOrder = order === 'asc' ? 1 : -1
    index.sort((a, b) => {
      const va = a[sortField] || ''
      const vb = b[sortField] || ''
      return va < vb ? -sortOrder : va > vb ? sortOrder : 0
    })

    // Paginate
    const off = Number(offset) || 0
    const lim = Number(limit) || 50
    const total = index.length
    const items = index.slice(off, off + lim)

    return response.json({ papers: items, total })
  } catch (error) {
    return response.status(500).json({ error: error.message })
  }
})

app.get('/api/papers/:id', (request, response) => {
  const paper = readPaper(request.params.id)
  if (!paper) return response.status(404).json({ error: 'Paper not found.' })
  return response.json(paper)
})

app.post('/api/papers', async (request, response) => {
  try {
    const { url, arxivId: rawId } = request.body
    const arxivId = rawId ? extractArxivId(rawId) : extractArxivId(url)
    if (!arxivId) {
      return response.status(400).json({ error: 'Valid arXiv URL or ID is required.' })
    }

    const paper = await findOrCreatePaper(arxivId)
    return response.status(201).json(paper)
  } catch (error) {
    return response.status(500).json({ error: error.message })
  }
})

app.put('/api/papers/:id', (request, response) => {
  const paper = readPaper(request.params.id)
  if (!paper) return response.status(404).json({ error: 'Paper not found.' })

  const { tags, notes, rating, readStatus } = request.body
  if (tags !== undefined) paper.tags = tags
  if (notes !== undefined) paper.notes = notes
  if (rating !== undefined) paper.rating = rating
  if (readStatus !== undefined) paper.readStatus = readStatus
  paper.updatedAt = new Date().toISOString()

  writePaper(paper)
  return response.json(paper)
})

app.delete('/api/papers/:id', (request, response) => {
  const paper = readPaper(request.params.id)
  if (!paper) return response.status(404).json({ error: 'Paper not found.' })
  deletePaperFile(request.params.id)
  return response.json({ deleted: true })
})

app.post('/api/papers/:id/extract', async (request, response) => {
  try {
    const paper = readPaper(request.params.id)
    if (!paper) return response.status(404).json({ error: 'Paper not found.' })

    const ar5ivUrl = `https://ar5iv.org/html/${paper.id}`
    const ar5ivResponse = await fetch(ar5ivUrl, { headers: { 'user-agent': 'LabFox/0.1' } })
    if (!ar5ivResponse.ok) {
      return response.status(502).json({ error: 'Failed to fetch from ar5iv.' })
    }

    const html = await ar5ivResponse.text()
    const tableEntries = extractTableEntries(html)
    const mainTable = selectMainTable(tableEntries)

    if (!mainTable) {
      paper.extraction = { sourceUrl: ar5ivUrl, mainTable: null, chartData: null, extractedAt: new Date().toISOString(), quality: 'failed' }
      writePaper(paper)
      return response.status(404).json({ error: 'No chartable table found.', paper })
    }

    const chart = tableToBars(mainTable.rows)
    paper.extraction = {
      sourceUrl: ar5ivUrl,
      mainTable: { caption: mainTable.caption || '', rows: mainTable.rows },
      chartData: { bars: chart.bars, inferredColumns: { label: chart.labelColumn, value: chart.valueColumn } },
      extractedAt: new Date().toISOString(),
      quality: 'good',
    }
    paper.updatedAt = new Date().toISOString()
    writePaper(paper)

    return response.json(paper)
  } catch (error) {
    return response.status(500).json({ error: error.message })
  }
})

app.get('/api/papers/:id/refs', (request, response) => {
  const paper = readPaper(request.params.id)
  if (!paper) return response.status(404).json({ error: 'Paper not found.' })
  return response.json({ references: paper.references || [] })
})

// --- Media Upload & Serving ---

app.post('/api/projects/:id/media', upload.single('file'), (request, response) => {
  try {
    const project = readProject(request.params.id)
    if (!request.file) {
      return response.status(400).json({ error: 'No file uploaded.' })
    }

    const mediaRef = {
      id: crypto.randomUUID(),
      filename: request.file.originalname,
      storedPath: `${request.params.id}/${request.file.filename}`,
      mimeType: request.file.mimetype,
      size: request.file.size,
    }

    // If slideId is provided, attach to that slide
    const { slideId } = request.body
    if (slideId) {
      const slide = project.slides.find((s) => s.id === slideId)
      if (slide) {
        slide.media.push(mediaRef)
        slide.updatedAt = new Date().toISOString()
        project.updatedAt = slide.updatedAt
        writeProject(project)
      }
    }

    return response.status(201).json({
      ...mediaRef,
      url: `/api/media/${mediaRef.storedPath}`,
    })
  } catch (err) {
    return response.status(err.message?.includes('allowed') ? 400 : 404).json({
      error: err.message || 'Upload failed.',
    })
  }
})

app.get('/api/media/:projectId/:filename', (request, response) => {
  const filePath = path.join(mediaDir, request.params.projectId, request.params.filename)

  if (!filePath.startsWith(mediaDir)) {
    return response.status(403).json({ error: 'Access denied.' })
  }

  if (!fs.existsSync(filePath)) {
    return response.status(404).json({ error: 'File not found.' })
  }

  return response.sendFile(filePath, {
    headers: { 'Cache-Control': 'public, max-age=86400' },
  })
})

app.delete('/api/projects/:id/media/:mediaId', (request, response) => {
  try {
    const project = readProject(request.params.id)
    let found = false

    for (const slide of project.slides) {
      const idx = slide.media.findIndex((m) => m.id === request.params.mediaId)
      if (idx >= 0) {
        const [removed] = slide.media.splice(idx, 1)
        // Delete file from disk
        const filePath = path.join(mediaDir, removed.storedPath)
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
        found = true
        break
      }
    }

    if (!found) {
      return response.status(404).json({ error: 'Media not found.' })
    }

    project.updatedAt = new Date().toISOString()
    writeProject(project)
    return response.json({ deleted: true })
  } catch {
    return response.status(404).json({ error: 'Project not found.' })
  }
})

// --- arXiv Chart → Slide ---

function barsToChartHtml(data) {
  const maxVal = Math.max(...data.bars.map((b) => b.value))
  const barItems = data.bars
    .map((b) => {
      const pct = maxVal > 0 ? (b.value / maxVal) * 100 : 0
      return `    <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
      <span style="width:120px;text-align:right;font-size:0.85rem;color:#555;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${b.label}</span>
      <div style="flex:1;background:#e8e8e8;border-radius:4px;height:24px;overflow:hidden">
        <div style="width:${pct.toFixed(1)}%;height:100%;background:#4caf50;border-radius:4px;transition:width 0.3s"></div>
      </div>
      <span style="width:50px;font-size:0.82rem;font-weight:600;color:#333">${b.value}</span>
    </div>`
    })
    .join('\n')

  return `<div class="slide">
  <h2>${data.paperTitle}</h2>
  <p style="font-size:0.82rem;color:#888;margin-bottom:16px">${data.tableCaption} — ${data.inferredColumns.label} vs ${data.inferredColumns.value}</p>
  <div style="padding:8px 0">
${barItems}
  </div>
</div>`
}

app.post('/api/projects/:id/slides/:slideId/arxiv', async (request, response) => {
  try {
    const project = readProject(request.params.id)
    const slide = project.slides.find((s) => s.id === request.params.slideId)
    if (!slide) {
      return response.status(404).json({ error: 'Slide not found.' })
    }

    const arxivId = extractArxivId(request.body?.url)
    if (!arxivId) {
      return response.status(400).json({ error: 'Invalid arXiv URL or ID.' })
    }

    const ar5ivUrl = `https://ar5iv.org/html/${arxivId}`
    const ar5ivResponse = await fetch(ar5ivUrl, { headers: { 'user-agent': 'LabFox/0.1' } })
    if (!ar5ivResponse.ok) {
      return response.status(502).json({ error: 'Failed to fetch from ar5iv.' })
    }

    const html = await ar5ivResponse.text()
    const tableEntries = extractTableEntries(html)
    const mainTable = selectMainTable(tableEntries)
    if (!mainTable) {
      return response.status(404).json({ error: 'No chartable table found.' })
    }

    const chart = tableToBars(mainTable.rows)
    const paperTitle = await fetchArxivTitle(arxivId)

    const chartData = {
      arxivId,
      paperTitle: paperTitle ?? `arXiv:${arxivId}`,
      bars: chart.bars,
      inferredColumns: {
        label: chart.labelColumn || '(label)',
        value: chart.valueColumn || '(value)',
      },
    }

    slide.arxivChart = chartData
    slide.title = chartData.paperTitle.length > 40
      ? chartData.paperTitle.slice(0, 40) + '...'
      : chartData.paperTitle
    slide.htmlContent = barsToChartHtml({
      ...chartData,
      tableCaption: mainTable.caption || 'Main numeric table',
    })
    slide.updatedAt = new Date().toISOString()
    project.updatedAt = slide.updatedAt

    writeProject(project)
    return response.json(slide)
  } catch (err) {
    return response.status(500).json({ error: err.message || 'arXiv extraction failed.' })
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
