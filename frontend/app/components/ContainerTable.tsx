import * as React from 'react'
import { api } from '../utils/api'
import { useQueryClient } from '@tanstack/react-query'
import { getUser } from '../utils/auth'

interface Port {
  ip?: string
  privatePort: number
  publicPort?: number
  type: string
}

interface Container {
  id: string
  names: string[]
  image: string
  status: string
  state: string
  ports: Port[]
  createdAt: string
  owner?: string
}

/* Inline SVG icons */
const PlayIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>
)
const StopIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>
)
const RestartIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 21h5v-5"/></svg>
)
const TrashIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
)
const BoxIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>
)
const ClockIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
)
const ActivityIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/></svg>
)
const ShieldIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
)
const LogsIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
)
const TerminalIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
)
const XIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
)

export function ContainerTable({ containers }: { containers: Container[] }) {
  const queryClient = useQueryClient()
  const [loading, setLoading] = React.useState<string | null>(null)
  const currentUser = getUser()
  const isSuperadmin = currentUser?.role === 'superadmin'

  // Logs modal state
  const [logsModal, setLogsModal] = React.useState<{open: boolean; id: string; name: string; logs: string; loading: boolean}>({
    open: false, id: '', name: '', logs: '', loading: false
  })

  // Exec modal state
  const [execModal, setExecModal] = React.useState<{open: boolean; id: string; name: string; command: string; output: string; loading: boolean}>({
    open: false, id: '', name: '', command: '', output: '', loading: false
  })

  const running = containers.filter((c) => c.state === 'running')
  const stopped = containers.filter((c) => c.state !== 'running')

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['containers'] })
  }

  const canManage = (container: Container) => {
    if (isSuperadmin) return true
    if (!container.owner) return false
    return container.owner === currentUser?.username
  }

  const doAction = async (id: string, action: string) => {
    setLoading(id + action)
    try {
      await api.post(`/containers/${id}/${action}`)
      refresh()
    } catch (err: any) {
      alert(err.response?.data?.message || err.message)
    } finally {
      setLoading(null)
    }
  }

  const removeContainer = async (id: string) => {
    if (!confirm('Are you sure you want to remove this container?')) return
    setLoading(id + 'remove')
    try {
      await api.delete(`/containers/${id}?force=true`)
      refresh()
    } catch (err: any) {
      alert(err.response?.data?.message || err.message)
    } finally {
      setLoading(null)
    }
  }

  const pruneContainers = async () => {
    if (!confirm('Prune all stopped containers?')) return
    try {
      await api.post('/containers/prune')
      refresh()
    } catch (err: any) {
      alert(err.response?.data?.message || err.message)
    }
  }

  const openLogs = async (id: string, name: string) => {
    setLogsModal({ open: true, id, name, logs: '', loading: true })
    try {
      const res = await api.get(`/containers/${id}/logs?tail=200`)
      const data = res.data.data
      const out = [data.stdout, data.stderr].filter(Boolean).join('\n')
      setLogsModal((prev) => ({ ...prev, logs: out || '(no logs)', loading: false }))
    } catch (err: any) {
      setLogsModal((prev) => ({ ...prev, logs: err.response?.data?.message || 'Failed to load logs', loading: false }))
    }
  }

  const runExec = async () => {
    if (!execModal.command.trim()) return
    setExecModal((prev) => ({ ...prev, loading: true, output: '' }))
    try {
      const res = await api.post(`/containers/${execModal.id}/exec`, { command: execModal.command })
      const data = res.data.data
      const out = [data.stdout, data.stderr].filter(Boolean).join('\n')
      setExecModal((prev) => ({ ...prev, output: out || '(no output)', loading: false }))
    } catch (err: any) {
      setExecModal((prev) => ({ ...prev, output: err.response?.data?.message || 'Exec failed', loading: false }))
    }
  }

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleString()
    } catch {
      return d
    }
  }

  const formatRelativeTime = (d: string) => {
    try {
      const diff = Date.now() - new Date(d).getTime()
      const minutes = Math.floor(diff / 60000)
      const hours = Math.floor(diff / 3600000)
      const days = Math.floor(diff / 86400000)
      if (minutes < 1) return 'Just now'
      if (minutes < 60) return `${minutes}m ago`
      if (hours < 24) return `${hours}h ago`
      return `${days}d ago`
    } catch {
      return d
    }
  }

  const StatusBadge = ({ state }: { state: string }) => {
    const isRunning = state === 'running'
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
        isRunning
          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
          : 'bg-slate-100 text-slate-600 ring-1 ring-slate-500/20'
      }`}>
        <span className={`w-1.5 h-1.5 rounded-full ${isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
        {state}
      </span>
    )
  }

  const OwnerBadge = ({ owner }: { owner?: string }) => {
    if (!owner) return <span className="text-[10px] text-slate-300">—</span>
    const isMine = owner === currentUser?.username
    return (
      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${
        isMine ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'
      }`}>
        <ShieldIcon />
        {owner}
      </span>
    )
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-4 shadow-sm">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
            <BoxIcon />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Total</p>
            <p className="text-2xl font-bold text-slate-900">{containers.length}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-4 shadow-sm">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
            <ActivityIcon />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Running</p>
            <p className="text-2xl font-bold text-slate-900">{running.length}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-4 shadow-sm">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-lg">
            <ClockIcon />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Stopped</p>
            <p className="text-2xl font-bold text-slate-900">{stopped.length}</p>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-slate-900">Containers</h2>
        {isSuperadmin && (
          <button
            onClick={pruneContainers}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
          >
            <TrashIcon />
            Prune Stopped
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold text-xs uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Container</th>
                <th className="px-6 py-4">Image</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Owner</th>
                <th className="px-6 py-4">Ports</th>
                <th className="px-6 py-4">Created</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {containers.map((c) => {
                const manageable = canManage(c)
                return (
                  <tr
                    key={c.id}
                    className="group hover:bg-slate-50/60 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xs shrink-0">
                          {c.names[0]?.replace('/', '').charAt(0).toUpperCase() || 'C'}
                        </div>
                        <div className="min-w-0 max-w-[200px]">
                          <p className="font-semibold text-slate-900 truncate" title={c.names.join(', ')}>
                            {c.names[0]?.replace('/', '') || '—'}
                          </p>
                          <p className="text-xs text-slate-400 font-mono mt-0.5">
                            {c.id.slice(0, 12)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-block max-w-[160px] truncate px-2.5 py-1 bg-slate-100 text-slate-700 rounded-md text-xs font-medium" title={c.image}>
                        {c.image}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge state={c.state} />
                      <p className="text-xs text-slate-400 mt-1.5">{c.status}</p>
                    </td>
                    <td className="px-6 py-4">
                      <OwnerBadge owner={c.owner} />
                    </td>
                    <td className="px-6 py-4">
                      {c.ports.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {c.ports.map((p, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-medium border border-indigo-100"
                            >
                              {p.publicPort ? `${p.publicPort}:` : ''}{p.privatePort}
                              <span className="text-indigo-400 ml-0.5">/{p.type}</span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs text-slate-600" title={formatDate(c.createdAt)}>
                        {formatRelativeTime(c.createdAt)}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          disabled={!!loading || !manageable}
                          onClick={() => openLogs(c.id, c.names[0]?.replace('/', '') || c.id.slice(0, 12))}
                          className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-40"
                          title={manageable ? 'View Logs' : 'Not your container'}
                        >
                          <LogsIcon />
                        </button>
                        {c.state === 'running' && (
                          <button
                            disabled={!!loading || !manageable}
                            onClick={() => setExecModal({ open: true, id: c.id, name: c.names[0]?.replace('/', '') || c.id.slice(0, 12), command: '', output: '', loading: false })}
                            className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-40"
                            title={manageable ? 'Exec' : 'Not your container'}
                          >
                            <TerminalIcon />
                          </button>
                        )}
                        {c.state !== 'running' && (
                          <button
                            disabled={!!loading || !manageable}
                            onClick={() => doAction(c.id, 'start')}
                            className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-40"
                            title={manageable ? 'Start' : 'Not your container'}
                          >
                            {loading === c.id + 'start' ? (
                              <span className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin inline-block" />
                            ) : (
                              <PlayIcon />
                            )}
                          </button>
                        )}
                        {c.state === 'running' && (
                          <button
                            disabled={!!loading || !manageable}
                            onClick={() => doAction(c.id, 'stop')}
                            className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors disabled:opacity-40"
                            title={manageable ? 'Stop' : 'Not your container'}
                          >
                            {loading === c.id + 'stop' ? (
                              <span className="w-4 h-4 border-2 border-amber-600 border-t-transparent rounded-full animate-spin inline-block" />
                            ) : (
                              <StopIcon />
                            )}
                          </button>
                        )}
                        <button
                          disabled={!!loading || !manageable}
                          onClick={() => doAction(c.id, 'restart')}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-40"
                          title={manageable ? 'Restart' : 'Not your container'}
                        >
                          {loading === c.id + 'restart' ? (
                            <span className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin inline-block" />
                          ) : (
                            <RestartIcon />
                          )}
                        </button>
                        <button
                          disabled={!!loading || !manageable}
                          onClick={() => removeContainer(c.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40"
                          title={manageable ? 'Remove' : 'Not your container'}
                        >
                          {loading === c.id + 'remove' ? (
                            <span className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin inline-block" />
                          ) : (
                            <TrashIcon />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {containers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-3 text-slate-400">
                      <BoxIcon />
                      <p className="text-sm">No containers found</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Logs Modal */}
      {logsModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-4xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-800">Logs: {logsModal.name}</h3>
              <button onClick={() => setLogsModal({ open: false, id: '', name: '', logs: '', loading: false })} className="text-slate-400 hover:text-slate-600">
                <XIcon />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-slate-900">
              {logsModal.loading ? (
                <div className="flex items-center justify-center py-8">
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <pre className="text-xs text-slate-200 font-mono whitespace-pre-wrap break-all">{logsModal.logs}</pre>
              )}
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-100">
              <button
                onClick={() => openLogs(logsModal.id, logsModal.name)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition"
              >
                Refresh
              </button>
              <button
                onClick={() => setLogsModal({ open: false, id: '', name: '', logs: '', loading: false })}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exec Modal */}
      {execModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-800">Exec: {execModal.name}</h3>
              <button onClick={() => setExecModal({ open: false, id: '', name: '', command: '', output: '', loading: false })} className="text-slate-400 hover:text-slate-600">
                <XIcon />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={execModal.command}
                  onChange={(e) => setExecModal((prev) => ({ ...prev, command: e.target.value }))}
                  onKeyDown={(e) => e.key === 'Enter' && runExec()}
                  placeholder="e.g. ls -la, ps aux, cat /etc/os-release"
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                <button
                  onClick={runExec}
                  disabled={execModal.loading || !execModal.command.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {execModal.loading && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  Run
                </button>
              </div>
              <div className="bg-slate-900 rounded-lg p-3 min-h-[200px] max-h-[400px] overflow-auto">
                {execModal.output ? (
                  <pre className="text-xs text-slate-200 font-mono whitespace-pre-wrap break-all">{execModal.output}</pre>
                ) : (
                  <p className="text-xs text-slate-500 italic">Output will appear here...</p>
                )}
              </div>
            </div>
            <div className="flex justify-end px-5 py-3 border-t border-slate-100">
              <button
                onClick={() => setExecModal({ open: false, id: '', name: '', command: '', output: '', loading: false })}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
