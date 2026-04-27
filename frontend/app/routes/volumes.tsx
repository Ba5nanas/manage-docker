import { createRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as React from 'react'
import { api } from '../utils/api'
import { getUser } from '../utils/auth'
import { rootRoute } from './__root'

export const volumesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/volumes',
  component: VolumesComponent,
})

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

function VolumesComponent() {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: ['volumes'],
    queryFn: () => api.get('/volumes').then((r) => r.data.data),
  })

  const [showForm, setShowForm] = React.useState(false)
  const [name, setName] = React.useState('')
  const [driver, setDriver] = React.useState('local')
  const [creating, setCreating] = React.useState(false)
  const [formError, setFormError] = React.useState('')

  const currentUser = getUser()
  const isSuperadmin = currentUser?.role === 'superadmin'

  const getOwner = (labels: Record<string, string> | undefined) => {
    return labels?.['manage-docker.owner'] || ''
  }

  const canManage = (owner: string) => {
    if (isSuperadmin) return true
    return owner === currentUser?.username
  }

  const createVolume = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    setCreating(true)
    try {
      await api.post('/volumes', { name, driver })
      setName('')
      setDriver('local')
      setShowForm(false)
      queryClient.invalidateQueries({ queryKey: ['volumes'] })
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to create volume')
    } finally {
      setCreating(false)
    }
  }

  const removeVolume = async (name: string) => {
    if (!confirm(`Remove volume "${name}"?`)) return
    try {
      await api.delete(`/volumes/${name}`)
      queryClient.invalidateQueries({ queryKey: ['volumes'] })
    } catch (err: any) {
      alert(err.response?.data?.message || err.message)
    }
  }

  if (isLoading) return <p>Loading volumes...</p>
  if (error) return <p className="text-red-600">Error loading volumes</p>

  const volumes = data || []

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Volumes</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
        >
          {showForm ? 'Cancel' : '+ Create Volume'}
        </button>
      </div>

      {showForm && (
        <div className="mb-6 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Create Volume</h3>
          {formError && (
            <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{formError}</div>
          )}
          <form onSubmit={createVolume} className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <label className="block text-xs font-medium text-slate-600 mb-1">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                placeholder="my-volume"
                required
              />
            </div>
            <div className="w-full sm:w-48">
              <label className="block text-xs font-medium text-slate-600 mb-1">Driver</label>
              <select
                value={driver}
                onChange={(e) => setDriver(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="local">local</option>
                <option value="nfs">nfs</option>
                <option value="tmpfs">tmpfs</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="w-full sm:w-auto px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {creating && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              Create
            </button>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 font-semibold text-xs uppercase tracking-wider">
            <tr>
              <th className="px-6 py-4">Name</th>
              <th className="px-6 py-4">Driver</th>
              <th className="px-6 py-4">Mountpoint</th>
              <th className="px-6 py-4">Owner</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {volumes.map((vol: any) => {
              const owner = getOwner(vol.Labels)
              const manageable = canManage(owner)
              return (
                <tr key={vol.Name} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-6 py-4 font-mono text-slate-900">{vol.Name}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded-md text-xs font-medium">{vol.Driver}</span>
                  </td>
                  <td className="px-6 py-4 text-slate-500 truncate max-w-xs">{vol.Mountpoint}</td>
                  <td className="px-6 py-4">
                    {owner ? (
                      <span className={`px-2 py-1 rounded-md text-xs font-medium ${
                        owner === currentUser?.username ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'
                      }`}>
                        {owner}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => removeVolume(vol.Name)}
                      disabled={!manageable}
                      className="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-medium transition disabled:opacity-40"
                      title={manageable ? 'Remove' : 'Not your volume'}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              )
            })}
            {volumes.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-400 text-sm">No volumes found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
