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

export function ContainerTable({ containers }: { containers: Container[] }) {
  const queryClient = useQueryClient()
  const [loading, setLoading] = React.useState<string | null>(null)
  const currentUser = getUser()
  const isSuperadmin = currentUser?.role === 'superadmin'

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
    </div>
  )
}
