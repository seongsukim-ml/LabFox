import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'

type Annotation = {
  id: string
  text: string
  color: string
  position: { x: number; y: number }
}

type MediaRef = {
  id: string
  filename: string
  storedPath: string
  mimeType: string
  size: number
}

type ArxivChart = {
  arxivId: string
  paperTitle: string
  bars: { label: string; value: number }[]
  inferredColumns: { label: string; value: string }
}

type Slide = {
  id: string
  order: number
  title: string
  htmlContent: string
  speakerNotes: string
  annotations: Annotation[]
  media: MediaRef[]
  arxivChart: ArxivChart | null
  createdAt: string
  updatedAt: string
}

type Meeting = {
  id: string
  title: string
  date: string
  venue: string
  slides: Slide[]
  createdAt: string
  updatedAt: string
}

type Project = {
  id: string
  title: string
  description: string
  status: string
  meetings: Meeting[]
  slides: Slide[]
  createdAt: string
  updatedAt: string
}

const API = '/api'

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data as T
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

function App() {
  const [view, setView] = useState<'dashboard' | 'project' | 'meeting'>('dashboard')
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  // Slide editor state
  const [activeSlide, setActiveSlide] = useState<Slide | null>(null)
  const [editorHtml, setEditorHtml] = useState('')
  const [editorNotes, setEditorNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Sidebar
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Present mode
  const [presentMode, setPresentMode] = useState(false)
  const [presentIndex, setPresentIndex] = useState(0)

  // Project create form
  const [showCreateProject, setShowCreateProject] = useState(false)
  const [newProjectTitle, setNewProjectTitle] = useState('')
  const [newProjectDesc, setNewProjectDesc] = useState('')

  // Meeting create form
  const [showCreateMeeting, setShowCreateMeeting] = useState(false)
  const [newMeetingTitle, setNewMeetingTitle] = useState('')
  const [newMeetingDate, setNewMeetingDate] = useState('')
  const [newMeetingVenue, setNewMeetingVenue] = useState('')

  // Project detail tab
  const [projectTab, setProjectTab] = useState<'meetings' | 'slides'>('meetings')

  // --- Data loading ---

  const loadProjects = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await request<{ projects: Project[] }>(`${API}/projects`)
      setProjects(data.projects)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  // --- Project operations ---

  const createProject = async () => {
    if (!newProjectTitle.trim()) return
    try {
      const project = await request<Project>(`${API}/projects`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: newProjectTitle, description: newProjectDesc }),
      })
      setProjects((prev) => [project, ...prev])
      setNewProjectTitle('')
      setNewProjectDesc('')
      setShowCreateProject(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create')
    }
  }

  const deleteProject = async (id: string) => {
    if (!globalThis.confirm('Delete this project and all its meetings?')) return
    try {
      await request(`${API}/projects/${id}`, { method: 'DELETE' })
      setProjects((prev) => prev.filter((p) => p.id !== id))
      if (selectedProject?.id === id) {
        setSelectedProject(null)
        setSelectedMeeting(null)
        setView('dashboard')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete')
    }
  }

  const openProject = async (id: string) => {
    try {
      const project = await request<Project>(`${API}/projects/${id}`)
      if (!project.meetings) project.meetings = []
      setSelectedProject(project)
      setSelectedMeeting(null)
      setActiveSlide(null)
      setProjectTab('meetings')
      setView('project')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open project')
    }
  }

  // --- Meeting operations ---

  const createMeeting = async () => {
    if (!selectedProject || !newMeetingTitle.trim()) return
    try {
      const meeting = await request<Meeting>(`${API}/projects/${selectedProject.id}/meetings`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: newMeetingTitle,
          date: newMeetingDate || new Date().toISOString().split('T')[0],
          venue: newMeetingVenue,
        }),
      })
      const updated = { ...selectedProject, meetings: [...selectedProject.meetings, meeting] }
      setSelectedProject(updated)
      setNewMeetingTitle('')
      setNewMeetingDate('')
      setNewMeetingVenue('')
      setShowCreateMeeting(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create meeting')
    }
  }

  const deleteMeeting = async (meetingId: string) => {
    if (!selectedProject || !globalThis.confirm('Delete this meeting?')) return
    try {
      await request(`${API}/projects/${selectedProject.id}/meetings/${meetingId}`, { method: 'DELETE' })
      const updated = {
        ...selectedProject,
        meetings: selectedProject.meetings.filter((m) => m.id !== meetingId),
      }
      setSelectedProject(updated)
      if (selectedMeeting?.id === meetingId) {
        setSelectedMeeting(null)
        setView('project')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete meeting')
    }
  }

  const openMeeting = (meeting: Meeting) => {
    setSelectedMeeting(meeting)
    setActiveSlide(null)
    setView('meeting')
  }

  const goBackToProject = () => {
    setSelectedMeeting(null)
    setActiveSlide(null)
    setView('project')
    // Refresh project data
    if (selectedProject) void openProject(selectedProject.id)
  }

  const goBackToDashboard = () => {
    setSelectedProject(null)
    setSelectedMeeting(null)
    setActiveSlide(null)
    setView('dashboard')
    void loadProjects()
  }

  // --- Slide operations (for meeting slides) ---

  const selectSlide = (slide: Slide) => {
    setActiveSlide(slide)
    setEditorHtml(slide.htmlContent)
    setEditorNotes(slide.speakerNotes)
  }

  const addSlide = async () => {
    if (!selectedProject || !selectedMeeting) return
    try {
      const slide = await request<Slide>(
        `${API}/projects/${selectedProject.id}/meetings/${selectedMeeting.id}/slides`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({}),
        },
      )
      const updated = { ...selectedMeeting, slides: [...selectedMeeting.slides, slide] }
      setSelectedMeeting(updated)
      selectSlide(slide)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add slide')
    }
  }

  const deleteSlide = async (slideId: string) => {
    if (!selectedProject || !selectedMeeting || !globalThis.confirm('Delete this slide?')) return
    try {
      await request(
        `${API}/projects/${selectedProject.id}/meetings/${selectedMeeting.id}/slides/${slideId}`,
        { method: 'DELETE' },
      )
      const remaining = selectedMeeting.slides.filter((s) => s.id !== slideId)
      setSelectedMeeting({ ...selectedMeeting, slides: remaining })
      if (activeSlide?.id === slideId) {
        if (remaining.length > 0) {
          selectSlide(remaining[0])
        } else {
          setActiveSlide(null)
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete slide')
    }
  }

  const saveSlide = useCallback(async (projectId: string, meetingId: string, slideId: string, html: string, notes: string) => {
    setSaving(true)
    try {
      const updated = await request<Slide>(
        `${API}/projects/${projectId}/meetings/${meetingId}/slides/${slideId}`,
        {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ htmlContent: html, speakerNotes: notes }),
        },
      )
      setActiveSlide(updated)
      setSelectedMeeting((prev) => {
        if (!prev) return prev
        return { ...prev, slides: prev.slides.map((s) => s.id === slideId ? updated : s) }
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save slide')
    } finally {
      setSaving(false)
    }
  }, [])

  const scheduleAutoSave = useCallback(
    (projectId: string, meetingId: string, slideId: string, html: string, notes: string) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      saveTimerRef.current = setTimeout(() => {
        void saveSlide(projectId, meetingId, slideId, html, notes)
      }, 800)
    },
    [saveSlide],
  )

  const onEditorHtmlChange = (value: string) => {
    setEditorHtml(value)
    if (selectedProject && selectedMeeting && activeSlide) {
      scheduleAutoSave(selectedProject.id, selectedMeeting.id, activeSlide.id, value, editorNotes)
    }
  }

  const onEditorNotesChange = (value: string) => {
    setEditorNotes(value)
    if (selectedProject && selectedMeeting && activeSlide) {
      scheduleAutoSave(selectedProject.id, selectedMeeting.id, activeSlide.id, editorHtml, value)
    }
  }

  // --- Image upload & arXiv ---

  const uploadImage = async (file: File) => {
    if (!selectedProject || !activeSlide) return
    const formData = new FormData()
    formData.append('file', file)
    formData.append('slideId', activeSlide.id)
    try {
      const res = await fetch(`${API}/projects/${selectedProject.id}/media`, {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      const imgTag = `<img src="${data.url}" alt="${file.name}" />`
      const newHtml = editorHtml + '\n' + imgTag
      setEditorHtml(newHtml)
      if (selectedMeeting && activeSlide) {
        scheduleAutoSave(selectedProject.id, selectedMeeting.id, activeSlide.id, newHtml, editorNotes)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    }
  }

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file && file.type.startsWith('image/')) {
      void uploadImage(file)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) void uploadImage(file)
    e.target.value = ''
  }

  const insertArxivChart = async () => {
    if (!selectedProject || !selectedMeeting || !activeSlide) return
    const url = globalThis.prompt('Enter arXiv URL or ID (e.g. 1706.03762):')
    if (!url) return
    try {
      const slide = await request<Slide>(
        `${API}/projects/${selectedProject.id}/slides/${activeSlide.id}/arxiv`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ url }),
        },
      )
      setActiveSlide(slide)
      setEditorHtml(slide.htmlContent)
      setSelectedMeeting((prev) => {
        if (!prev) return prev
        return { ...prev, slides: prev.slides.map((s) => s.id === slide.id ? slide : s) }
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'arXiv extraction failed')
    }
  }

  // --- Present mode ---

  const enterPresentMode = () => {
    if (!selectedMeeting || selectedMeeting.slides.length === 0) return
    const idx = activeSlide
      ? selectedMeeting.slides.findIndex((s) => s.id === activeSlide.id)
      : 0
    setPresentIndex(Math.max(idx, 0))
    setPresentMode(true)
  }

  const exitPresentMode = () => {
    setPresentMode(false)
  }

  useEffect(() => {
    if (!presentMode) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { exitPresentMode(); return }
      if (!selectedMeeting) return
      const total = selectedMeeting.slides.length
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault()
        setPresentIndex((i) => Math.min(i + 1, total - 1))
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setPresentIndex((i) => Math.max(i - 1, 0))
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [presentMode, selectedMeeting])

  const slidePreviewSrcdoc = (html: string) => `<!DOCTYPE html>
<html><head><style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Inter', sans-serif; background: #fff; color: #1a1a1a; padding: 32px 40px; }
  .slide { max-width: 100%; }
  .slide h1 { font-size: 1.8rem; font-weight: 700; margin-bottom: 16px; }
  .slide h2 { font-size: 1.4rem; font-weight: 600; margin-bottom: 12px; }
  .slide p { font-size: 1rem; line-height: 1.7; margin-bottom: 8px; }
  .slide ul, .slide ol { padding-left: 24px; margin-bottom: 8px; }
  .slide li { margin-bottom: 4px; }
  .slide img { max-width: 100%; border-radius: 6px; }
  .slide code { background: #f0f0f0; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
  .slide pre { background: #f5f5f5; padding: 16px; border-radius: 8px; overflow-x: auto; margin-bottom: 12px; }
  .slide table { border-collapse: collapse; width: 100%; margin-bottom: 12px; }
  .slide th, .slide td { border: 1px solid #e2e2e2; padding: 8px 12px; text-align: left; }
  .slide th { background: #f5f5f5; font-weight: 600; }
</style></head><body>${html}</body></html>`

  // Filter projects
  const filtered = projects.filter((p) => {
    if (search) {
      const q = search.toLowerCase()
      return p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    }
    return true
  })

  // Sidebar (shared)
  const sidebar = (
    <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-brand">
        <span className="sidebar-brand-icon">🦊</span>
        {!sidebarCollapsed && <span className="sidebar-brand-text">LabFox</span>}
      </div>

      <div className="sidebar-divider" />

      {!sidebarCollapsed && <p className="sidebar-section-label">Navigation</p>}
      <ul className="nav-list">
        <li>
          <button
            type="button"
            className={`nav-item ${view === 'dashboard' ? 'active' : ''}`}
            onClick={goBackToDashboard}
            title="Dashboard"
          >
            <span className="nav-icon">🏠</span>
            <span className="nav-label">Dashboard</span>
          </button>
        </li>
      </ul>

      {selectedProject && (
        <>
          <div className="sidebar-divider" />
          {!sidebarCollapsed && <p className="sidebar-section-label">Project</p>}
          <ul className="nav-list">
            <li>
              <button
                type="button"
                className={`nav-item ${view === 'project' ? 'active' : ''}`}
                onClick={() => { setView('project'); setSelectedMeeting(null); setActiveSlide(null) }}
                title={selectedProject.title}
              >
                <span className="nav-icon">📁</span>
                <span className="nav-label">{selectedProject.title}</span>
              </button>
            </li>
            {selectedProject.meetings.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  className={`nav-item nav-item-nested ${selectedMeeting?.id === m.id ? 'active' : ''}`}
                  onClick={() => openMeeting(m)}
                  title={m.title}
                >
                  <span className="nav-icon">📅</span>
                  <span className="nav-label">{m.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="sidebar-divider" />

      {!sidebarCollapsed && <p className="sidebar-section-label">Tools</p>}
      <ul className="nav-list">
        <li>
          <button type="button" className="nav-item" onClick={() => { /* future */ }} title="arXiv Charts">
            <span className="nav-icon">📊</span>
            <span className="nav-label">arXiv Charts</span>
          </button>
        </li>
        <li>
          <button type="button" className="nav-item" onClick={() => { /* future */ }} title="Media">
            <span className="nav-icon">🖼️</span>
            <span className="nav-label">Media</span>
          </button>
        </li>
      </ul>

      <div className="sidebar-spacer" />
      <div className="sidebar-divider" />
      <button
        type="button"
        className="nav-item sidebar-collapse-btn"
        onClick={() => setSidebarCollapsed((v) => !v)}
        title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <span className={`nav-icon collapse-arrow ${sidebarCollapsed ? 'rotated' : ''}`}>‹</span>
        <span className="nav-label">Collapse</span>
      </button>
    </aside>
  )

  // ─── Meeting Detail View (Slide Editor) ───
  if (view === 'meeting' && selectedProject && selectedMeeting) {
    return (
      <div className="app-shell">
        {sidebar}
        <div className="main-content">
          <div className="detail-header">
            <button type="button" className="detail-back" onClick={goBackToProject}>
              ← Back to {selectedProject.title}
            </button>
            <div className="detail-title-row">
              <h1 className="detail-title">{selectedMeeting.title}</h1>
              <div className="detail-actions">
                <span className="save-indicator">{saving ? 'Saving...' : activeSlide ? 'Saved' : ''}</span>
                {selectedMeeting.slides.length > 0 && (
                  <button type="button" className="btn-present" onClick={enterPresentMode}>
                    Present
                  </button>
                )}
                <button type="button" className="btn-danger" onClick={() => void deleteMeeting(selectedMeeting.id)}>
                  Delete
                </button>
              </div>
            </div>
            <div className="detail-tags">
              <span className="card-tag orange">{formatDate(selectedMeeting.date)}</span>
              {selectedMeeting.venue && <span className="card-tag purple">{selectedMeeting.venue}</span>}
              <span className="card-tag gray">{selectedMeeting.slides.length} slides</span>
            </div>
          </div>

          {error && <div className="error-banner">{error}</div>}

          {presentMode && selectedMeeting.slides.length > 0 && (
            <div className="present-overlay">
              <div className="present-slide-container">
                <iframe
                  className="present-slide-iframe"
                  srcDoc={slidePreviewSrcdoc(selectedMeeting.slides[presentIndex]?.htmlContent || '')}
                  sandbox="allow-same-origin"
                  title="Presentation slide"
                />
              </div>
              <div className="present-controls">
                <div className="present-nav">
                  <button
                    type="button"
                    className="present-nav-btn"
                    onClick={() => setPresentIndex((i) => Math.max(i - 1, 0))}
                    disabled={presentIndex === 0}
                  >
                    ←
                  </button>
                  <span className="present-counter">
                    {presentIndex + 1} / {selectedMeeting.slides.length}
                  </span>
                  <button
                    type="button"
                    className="present-nav-btn"
                    onClick={() => setPresentIndex((i) => Math.min(i + 1, selectedMeeting.slides.length - 1))}
                    disabled={presentIndex === selectedMeeting.slides.length - 1}
                  >
                    →
                  </button>
                  <button type="button" className="present-exit-btn" onClick={exitPresentMode}>
                    ESC
                  </button>
                </div>
                <div className="present-notes">
                  <div className="present-notes-label">Speaker Notes</div>
                  <div className="present-notes-content">
                    {selectedMeeting.slides[presentIndex]?.speakerNotes || 'No notes for this slide.'}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="slide-workspace">
            <div className="slide-list">
              <div className="slide-list-header">
                <span className="slide-list-title">Slides</span>
                <button type="button" className="btn-primary btn-sm" onClick={() => void addSlide()}>
                  + Add
                </button>
              </div>
              <div className="slide-list-items">
                {selectedMeeting.slides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    className={`slide-thumb ${activeSlide?.id === slide.id ? 'active' : ''}`}
                    onClick={() => selectSlide(slide)}
                  >
                    <span className="slide-thumb-num">{idx + 1}</span>
                    <span className="slide-thumb-title">{slide.title}</span>
                    <button
                      type="button"
                      className="slide-thumb-delete"
                      onClick={(e) => { e.stopPropagation(); void deleteSlide(slide.id) }}
                      title="Delete slide"
                    >
                      ×
                    </button>
                  </button>
                ))}
                {selectedMeeting.slides.length === 0 && (
                  <div className="slide-list-empty">
                    <p>No slides yet</p>
                    <p>Click + Add to create your first slide</p>
                  </div>
                )}
              </div>
            </div>

            {activeSlide ? (
              <div className="slide-editor-area">
                <div className="slide-editor-panels">
                  <div
                    className="slide-editor-pane"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleFileDrop}
                  >
                    <div className="pane-header">
                      <span className="pane-label">HTML Editor</span>
                      <div className="pane-tools">
                        <label className="pane-tool-btn">
                          Upload
                          <input type="file" accept="image/*" onChange={handleFileSelect} hidden />
                        </label>
                        <button type="button" className="pane-tool-btn" onClick={() => void insertArxivChart()}>
                          arXiv Chart
                        </button>
                      </div>
                    </div>
                    <textarea
                      className="slide-code-editor"
                      value={editorHtml}
                      onChange={(e) => onEditorHtmlChange(e.target.value)}
                      spellCheck={false}
                      placeholder="Write HTML here. Drag and drop images onto this area."
                    />
                  </div>

                  <div className="slide-preview-pane">
                    <div className="pane-header">
                      <span className="pane-label">Preview</span>
                    </div>
                    <iframe
                      className="slide-preview-iframe"
                      srcDoc={slidePreviewSrcdoc(editorHtml)}
                      sandbox="allow-same-origin"
                      title="Slide preview"
                    />
                  </div>
                </div>

                <div className="slide-notes-pane">
                  <div className="pane-header">
                    <span className="pane-label">Speaker Notes</span>
                  </div>
                  <textarea
                    className="slide-notes-editor"
                    value={editorNotes}
                    onChange={(e) => onEditorNotesChange(e.target.value)}
                    placeholder="Add speaker notes here..."
                  />
                </div>
              </div>
            ) : (
              <div className="slide-editor-area">
                <div className="slide-editor-empty">
                  <div className="empty-icon">📝</div>
                  <p>Select a slide to edit, or add a new one.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // ─── Project Detail View ───
  if (view === 'project' && selectedProject) {
    return (
      <div className="app-shell">
        {sidebar}
        <div className="main-content">
          <div className="detail-header">
            <button type="button" className="detail-back" onClick={goBackToDashboard}>
              ← Back to Dashboard
            </button>
            <div className="detail-title-row">
              <h1 className="detail-title">{selectedProject.title}</h1>
              <div className="detail-actions">
                <button type="button" className="btn-danger" onClick={() => void deleteProject(selectedProject.id)}>
                  Delete Project
                </button>
              </div>
            </div>
            {selectedProject.description && (
              <p className="detail-desc">{selectedProject.description}</p>
            )}
            <div className="detail-tags">
              <span className="card-tag blue">{selectedProject.status}</span>
              <span className="card-tag gray">{selectedProject.meetings.length} meetings</span>
              <span className="card-tag gray">Created {formatDate(selectedProject.createdAt)}</span>
            </div>

            <div className="project-tabs">
              <button
                type="button"
                className={`top-tab ${projectTab === 'meetings' ? 'active' : ''}`}
                onClick={() => setProjectTab('meetings')}
              >
                Meetings
              </button>
              <button
                type="button"
                className={`top-tab ${projectTab === 'slides' ? 'active' : ''}`}
                onClick={() => setProjectTab('slides')}
              >
                Slides
              </button>
            </div>
          </div>

          {error && <div className="error-banner">{error}</div>}

          {projectTab === 'meetings' && (
            <div className="card-area">
              <div className="section-header">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setShowCreateMeeting(!showCreateMeeting)}
                >
                  + New Meeting
                </button>
              </div>

              {showCreateMeeting && (
                <div className="create-panel">
                  <div className="create-field" style={{ flex: 1 }}>
                    <label>Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Lab Meeting Week 12"
                      value={newMeetingTitle}
                      onChange={(e) => setNewMeetingTitle(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') void createMeeting() }}
                      autoFocus
                    />
                  </div>
                  <div className="create-field">
                    <label>Date</label>
                    <input
                      type="date"
                      value={newMeetingDate}
                      onChange={(e) => setNewMeetingDate(e.target.value)}
                    />
                  </div>
                  <div className="create-field">
                    <label>Venue</label>
                    <input
                      type="text"
                      placeholder="e.g. Lab Meeting"
                      value={newMeetingVenue}
                      onChange={(e) => setNewMeetingVenue(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => void createMeeting()}
                    disabled={!newMeetingTitle.trim()}
                  >
                    Create
                  </button>
                  <button
                    type="button"
                    className="filter-btn"
                    onClick={() => setShowCreateMeeting(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}

              {selectedProject.meetings.length === 0 && !showCreateMeeting && (
                <div className="empty-state">
                  <div className="empty-icon">📅</div>
                  <p>No meetings yet.</p>
                  <p>Click <strong>+ New Meeting</strong> to schedule your first presentation.</p>
                </div>
              )}

              {selectedProject.meetings.length > 0 && (
                <div className="card-grid" style={{ padding: '20px 24px' }}>
                  {[...selectedProject.meetings]
                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                    .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className="project-card"
                      onClick={() => openMeeting(m)}
                    >
                      <div className="card-thumbnail">
                        <span className="card-thumb-icon">📅</span>
                      </div>
                      <div className="card-body">
                        <h3 className="card-title">{m.title}</h3>
                        <p className="card-meta">
                          {m.slides.length} slides · {formatDate(m.date)}
                        </p>
                        <div className="card-tags">
                          <span className="card-tag orange">{formatDate(m.date)}</span>
                          {m.venue && <span className="card-tag purple">{m.venue}</span>}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {projectTab === 'slides' && (
            <div className="card-area">
              <div className="empty-state">
                <div className="empty-icon">📝</div>
                <p>Project-level slides coming soon.</p>
                <p>Use meetings to create and present slides.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  // ─── Dashboard View ───
  return (
    <div className="app-shell">
      {sidebar}
      <div className="main-content">
        <div className="top-header">
          <div className="top-header-row">
            <div>
              <h1 className="top-title">🦊 LabFox Dashboard</h1>
              <p className="top-subtitle">
                {projects.length} projects
              </p>
            </div>
            <div className="top-tabs">
              <a
                className="top-tab"
                href="https://github.com/seongsukim-ml/LabFox"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
              </a>
            </div>
          </div>
        </div>

        <div className="filter-bar">
          <input
            type="text"
            className="filter-input"
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="button" className="btn-primary" onClick={() => setShowCreateProject(!showCreateProject)}>
            + New Project
          </button>
        </div>

        {showCreateProject && (
          <div className="create-panel">
            <div className="create-field" style={{ flex: 1 }}>
              <label>Title</label>
              <input
                type="text"
                placeholder="e.g. Attention Mechanism Research"
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void createProject() }}
                autoFocus
              />
            </div>
            <div className="create-field" style={{ flex: 1 }}>
              <label>Description</label>
              <input
                type="text"
                placeholder="Optional description..."
                value={newProjectDesc}
                onChange={(e) => setNewProjectDesc(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() => void createProject()}
              disabled={!newProjectTitle.trim()}
            >
              Create
            </button>
            <button
              type="button"
              className="filter-btn"
              onClick={() => setShowCreateProject(false)}
            >
              Cancel
            </button>
          </div>
        )}

        {error && <div className="error-banner">{error}</div>}

        <div className="card-area">
          {loading && (
            <div className="empty-state">
              <p>Loading...</p>
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon">📋</div>
              <p>No projects found.</p>
              <p>Click <strong>+ New Project</strong> to create your first project.</p>
            </div>
          )}

          {!loading && filtered.length > 0 && (
            <div className="card-grid">
              {filtered.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="project-card"
                  onClick={() => void openProject(p.id)}
                >
                  <div className="card-thumbnail">
                    <span className="card-thumb-icon">📁</span>
                  </div>
                  <div className="card-body">
                    <h3 className="card-title">{p.title}</h3>
                    {p.description && <p className="card-subtitle">{p.description}</p>}
                    <p className="card-meta">
                      {(p.meetings || []).length} meetings · {formatDate(p.updatedAt)}
                    </p>
                    <div className="card-tags">
                      <span className="card-tag green">{p.status}</span>
                      <span className="card-tag gray">{(p.meetings || []).length} meetings</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default App
