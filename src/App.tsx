import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

type EntryType = 'directory' | 'file'

type FsEntry = {
  name: string
  path: string
  type: EntryType
  size: number
  modifiedAt: string
}

type FsListResponse = {
  dir: string
  entries: FsEntry[]
}

type FsFileResponse = {
  path: string
  content: string
  size: number
  modifiedAt: string
}

type FsSaveResponse = {
  path: string
  size: number
  modifiedAt: string
  saved: true
}

type FileMeta = {
  size: number
  modifiedAt: string
}

type WorkspaceFolder = {
  name: string
  path: string
  createdAt: string
  modifiedAt: string
}

type WorkspaceType = 'projects' | 'meetings'

type TreeNode = {
  name: string
  path: string
  type: EntryType
  children?: TreeNode[]
  expanded?: boolean
  loaded?: boolean
  loading?: boolean
}

const ROOT_LABEL = 'Project'

const isHtmlFile = (filePath: string) => /\.html?$/i.test(filePath)

const formatBytes = (size: number) => {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

const encodePathForUrl = (inputPath: string) =>
  inputPath
    .split('/')
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join('/')

const createNodeFromEntry = (entry: FsEntry): TreeNode => {
  if (entry.type === 'directory') {
    return {
      name: entry.name,
      path: entry.path,
      type: 'directory',
      children: [],
      expanded: false,
      loaded: false,
      loading: false,
    }
  }

  return {
    name: entry.name,
    path: entry.path,
    type: 'file',
  }
}

const patchNodeByPath = (
  node: TreeNode,
  targetPath: string,
  updater: (node: TreeNode) => TreeNode,
): TreeNode => {
  if (node.path === targetPath) {
    return updater(node)
  }

  if (!node.children || node.children.length === 0) {
    return node
  }

  let changed = false
  const nextChildren = node.children.map((child) => {
    const updatedChild = patchNodeByPath(child, targetPath, updater)
    if (updatedChild !== child) changed = true
    return updatedChild
  })

  if (!changed) {
    return node
  }

  return {
    ...node,
    children: nextChildren,
  }
}

async function requestJson<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init)
  let payload: unknown = null

  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
      const message =
        typeof payload === 'object' &&
        payload !== null &&
        'error' in payload &&
        typeof payload.error === 'string'
          ? payload.error
          : `Request failed (${response.status})`
    throw new Error(message)
  }

  return payload as T
}

function App() {
  const [tree, setTree] = useState<TreeNode>({
    name: ROOT_LABEL,
    path: '',
    type: 'directory',
    children: [],
    expanded: true,
    loaded: false,
    loading: false,
  })
  const [selectedFile, setSelectedFile] = useState('')
  const [editorValue, setEditorValue] = useState('')
  const [savedValue, setSavedValue] = useState('')
  const [fileMeta, setFileMeta] = useState<FileMeta | null>(null)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [loadingFile, setLoadingFile] = useState(false)
  const [savingFile, setSavingFile] = useState(false)
  const [previewVersion, setPreviewVersion] = useState(0)

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceType>('projects')
  const [workspaceFolders, setWorkspaceFolders] = useState<WorkspaceFolder[]>([])
  const [loadingWorkspace, setLoadingWorkspace] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [creatingFolder, setCreatingFolder] = useState(false)

  const isDirty = useMemo(
    () => selectedFile.length > 0 && editorValue !== savedValue,
    [editorValue, savedValue, selectedFile],
  )

  const patchTree = useCallback((targetPath: string, updater: (node: TreeNode) => TreeNode) => {
    setTree((prev) => patchNodeByPath(prev, targetPath, updater))
  }, [])

  const loadDirectory = useCallback(
    async (dirPath: string) => {
      patchTree(dirPath, (node) => ({
        ...node,
        loading: true,
        expanded: true,
      }))

      try {
        const result = await requestJson<FsListResponse>(
          `/api/fs/list?dir=${encodeURIComponent(dirPath)}`,
        )

        patchTree(dirPath, (node) => ({
          ...node,
          loading: false,
          loaded: true,
          expanded: true,
          children: result.entries.map(createNodeFromEntry),
        }))

        setErrorMessage('')
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not load the folder.'
        patchTree(dirPath, (node) => ({
          ...node,
          loading: false,
        }))
        setErrorMessage(message)
      }
    },
    [patchTree],
  )

  const openFile = useCallback(
    async (filePath: string, skipDirtyCheck = false) => {
      if (isDirty && selectedFile && selectedFile !== filePath && !skipDirtyCheck) {
        const proceed = globalThis.confirm('You have unsaved changes. Continue and discard them?')
        if (!proceed) return
      }

      setLoadingFile(true)
      setErrorMessage('')

      try {
        const result = await requestJson<FsFileResponse>(
          `/api/fs/file?path=${encodeURIComponent(filePath)}`,
        )
        setSelectedFile(result.path)
        setEditorValue(result.content)
        setSavedValue(result.content)
        setFileMeta({
          size: result.size,
          modifiedAt: result.modifiedAt,
        })
        setStatusMessage(`Opened ${result.path}`)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not open the file.'
        setErrorMessage(message)
      } finally {
        setLoadingFile(false)
      }
    },
    [isDirty, selectedFile],
  )

  const saveFile = useCallback(async () => {
    if (!selectedFile) return

    setSavingFile(true)
    setErrorMessage('')

    try {
      const result = await requestJson<FsSaveResponse>('/api/fs/file', {
        method: 'PUT',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          path: selectedFile,
          content: editorValue,
        }),
      })

      setSavedValue(editorValue)
      setFileMeta({
        size: result.size,
        modifiedAt: result.modifiedAt,
      })
      setStatusMessage(`Saved ${result.path}`)

      if (isHtmlFile(result.path)) {
        setPreviewVersion((prev) => prev + 1)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save the file.'
      setErrorMessage(message)
    } finally {
      setSavingFile(false)
    }
  }, [editorValue, selectedFile])

  const loadWorkspace = useCallback(async (type: WorkspaceType) => {
    setLoadingWorkspace(true)
    try {
      const result = await requestJson<{ type: string; folders: WorkspaceFolder[] }>(
        `/api/workspace/list?type=${type}`,
      )
      setWorkspaceFolders(result.folders)
      setErrorMessage('')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not load workspace.'
      setErrorMessage(message)
    } finally {
      setLoadingWorkspace(false)
    }
  }, [])

  const createFolder = useCallback(async () => {
    if (!newFolderName.trim()) return

    setCreatingFolder(true)
    try {
      await requestJson('/api/workspace/create', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: workspaceTab, name: newFolderName.trim() }),
      })
      setNewFolderName('')
      setStatusMessage(`Created ${workspaceTab.slice(0, -1)}: ${newFolderName.trim()}`)
      void loadWorkspace(workspaceTab)
      void loadDirectory('')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create folder.'
      setErrorMessage(message)
    } finally {
      setCreatingFolder(false)
    }
  }, [newFolderName, workspaceTab, loadWorkspace, loadDirectory])

  const openWorkspaceFolder = useCallback(
    (folder: WorkspaceFolder) => {
      void loadDirectory(folder.path)
      patchTree('', (root) => ({ ...root, expanded: true }))
    },
    [loadDirectory, patchTree],
  )

  useEffect(() => {
    void loadDirectory('')
  }, [loadDirectory])

  useEffect(() => {
    void loadWorkspace(workspaceTab)
  }, [workspaceTab, loadWorkspace])

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDirty) return
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (isDirty && !savingFile) {
          void saveFile()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isDirty, saveFile, savingFile])

  const previewUrl = useMemo(() => {
    if (!selectedFile || !isHtmlFile(selectedFile)) return ''
    return `/project-files/${encodePathForUrl(selectedFile)}?v=${previewVersion}`
  }, [previewVersion, selectedFile])

  const toggleDirectory = (node: TreeNode) => {
    if (node.type !== 'directory') return

    if (node.expanded) {
      patchTree(node.path, (current) => ({
        ...current,
        expanded: false,
      }))
      return
    }

    if (node.loaded) {
      patchTree(node.path, (current) => ({
        ...current,
        expanded: true,
      }))
      return
    }

    void loadDirectory(node.path)
  }

  const renderTreeNode = (node: TreeNode, depth: number) => {
    const paddingLeft = 10 + depth * 14

    if (node.type === 'directory') {
      return (
        <li key={node.path || '__root'} className="tree-item">
          <button
            type="button"
            className="tree-node directory"
            style={{ paddingLeft }}
            onClick={() => toggleDirectory(node)}
          >
            <span className="caret">{node.expanded ? '▾' : '▸'}</span>
            <span className="tree-label">{node.name}</span>
            {node.loading && <span className="meta">loading...</span>}
          </button>

          {node.expanded && node.children && node.children.length > 0 && (
            <ul className="tree-list">{node.children.map((child) => renderTreeNode(child, depth + 1))}</ul>
          )}

          {node.expanded && node.loaded && node.children?.length === 0 && (
            <p className="empty-dir" style={{ paddingLeft: paddingLeft + 22 }}>
              (empty)
            </p>
          )}
        </li>
      )
    }

    const isSelected = selectedFile === node.path
    return (
      <li key={node.path} className="tree-item">
        <button
          type="button"
          className={`tree-node file ${isSelected ? 'selected' : ''}`}
          style={{ paddingLeft }}
          onClick={() => {
            void openFile(node.path)
          }}
        >
          <span className="caret">•</span>
          <span className="tree-label">{node.name}</span>
          {isSelected && isDirty && <span className="meta">modified</span>}
        </button>
      </li>
    )
  }

  return (
    <div className="viewer-app">
      <header className="viewer-header panel">
        <div>
          <p className="eyebrow">LabFox Internal Tooling</p>
          <h1>HTML Project Viewer</h1>
          <p className="subtitle">Browse, edit, and preview project files.</p>
        </div>
        <div className="header-actions">
          <button type="button" onClick={() => void loadDirectory('')}>
            Reload Tree
          </button>
          <button
            type="button"
            className="primary"
            disabled={!isDirty || !selectedFile || savingFile}
            onClick={() => {
              void saveFile()
            }}
          >
            {savingFile ? 'Saving...' : 'Save (Ctrl/Cmd+S)'}
          </button>
        </div>
      </header>

      {statusMessage && <p className="status-message">{statusMessage}</p>}
      {errorMessage && <p className="error-message">{errorMessage}</p>}

      <section className="workspace-bar panel">
        <div className="workspace-tabs">
          <button
            type="button"
            className={workspaceTab === 'projects' ? 'tab active' : 'tab'}
            onClick={() => setWorkspaceTab('projects')}
          >
            Projects
          </button>
          <button
            type="button"
            className={workspaceTab === 'meetings' ? 'tab active' : 'tab'}
            onClick={() => setWorkspaceTab('meetings')}
          >
            Meetings
          </button>
        </div>

        <div className="workspace-create">
          <input
            type="text"
            placeholder={`New ${workspaceTab.slice(0, -1)} name...`}
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void createFolder()
            }}
            disabled={creatingFolder}
          />
          <button
            type="button"
            className="primary"
            disabled={!newFolderName.trim() || creatingFolder}
            onClick={() => void createFolder()}
          >
            {creatingFolder ? 'Creating...' : 'Create'}
          </button>
        </div>

        <div className="workspace-list">
          {loadingWorkspace && <span className="meta">Loading...</span>}
          {!loadingWorkspace && workspaceFolders.length === 0 && (
            <span className="meta">No {workspaceTab} yet. Create one above.</span>
          )}
          {workspaceFolders.map((folder) => (
            <button
              key={folder.path}
              type="button"
              className="workspace-folder"
              onClick={() => openWorkspaceFolder(folder)}
            >
              <span className="folder-name">{folder.name}</span>
              <span className="meta">{formatTime(folder.modifiedAt)}</span>
            </button>
          ))}
        </div>
      </section>

      <main className="viewer-layout">
        <aside className="panel pane tree-pane">
          <p className="pane-title">Files</p>
          <ul className="tree-list">{renderTreeNode(tree, 0)}</ul>
        </aside>

        <section className="panel pane editor-pane">
          <div className="editor-toolbar">
            <strong>{selectedFile || 'Select a file to begin'}</strong>
            <div className="editor-meta">
              {fileMeta && <span>{formatBytes(fileMeta.size)}</span>}
              {fileMeta && <span>{formatTime(fileMeta.modifiedAt)}</span>}
              <button
                type="button"
                disabled={!selectedFile || loadingFile}
                onClick={() => {
                  if (selectedFile) {
                    void openFile(selectedFile, true)
                  }
                }}
              >
                Reload File
              </button>
            </div>
          </div>

          <textarea
            className="editor"
            value={editorValue}
            onChange={(event) => setEditorValue(event.target.value)}
            placeholder="Pick a file from the tree to edit it here."
            disabled={!selectedFile || loadingFile}
            spellCheck={false}
          />
        </section>

        <section className="panel pane preview-pane">
          <p className="pane-title">HTML Preview</p>
          {previewUrl ? (
            <iframe key={previewUrl} className="preview-frame" src={previewUrl} title="HTML preview" />
          ) : (
            <p className="preview-empty">
              Select an `.html` file to render it here. The preview refreshes after save.
            </p>
          )}
        </section>
      </main>
    </div>
  )
}

export default App
