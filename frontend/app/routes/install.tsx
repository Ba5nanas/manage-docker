import { createRoute } from '@tanstack/react-router'
import * as React from 'react'
import { api } from '../utils/api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { rootRoute } from './__root'

export const installRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/install',
  component: InstallComponent,
})

function InstallComponent() {
  const queryClient = useQueryClient()
  const { data: meData } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get('/auth/me').then((r) => r.data.data),
  })

  const [image, setImage] = React.useState('')
  const [tag, setTag] = React.useState('latest')
  const [name, setName] = React.useState('')
  const [ports, setPorts] = React.useState<{ host: string; container: string }[]>([{ host: '', container: '' }])
  const [envVars, setEnvVars] = React.useState<string[]>([''])
  const [volumes, setVolumes] = React.useState<{ host: string; container: string }[]>([{ host: '', container: '' }])
  const [networks, setNetworks] = React.useState<string[]>([''])

  // Permissions
  const [privileged, setPrivileged] = React.useState(false)
  const [capAdd, setCapAdd] = React.useState('')
  const [capDrop, setCapDrop] = React.useState('')
  const [securityOpt, setSecurityOpt] = React.useState('')
  const [user, setUser] = React.useState('')
  const [restartPolicy, setRestartPolicy] = React.useState('')

  const [showAdvanced, setShowAdvanced] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [success, setSuccess] = React.useState('')

  const addPort = () => setPorts([...ports, { host: '', container: '' }])
  const removePort = (i: number) => setPorts(ports.filter((_, idx) => idx !== i))
  const updatePort = (i: number, field: 'host' | 'container', value: string) => {
    const next = [...ports]
    next[i][field] = value
    setPorts(next)
  }

  const addEnv = () => setEnvVars([...envVars, ''])
  const removeEnv = (i: number) => setEnvVars(envVars.filter((_, idx) => idx !== i))
  const updateEnv = (i: number, value: string) => {
    const next = [...envVars]
    next[i] = value
    setEnvVars(next)
  }

  const addVolume = () => setVolumes([...volumes, { host: '', container: '' }])
  const removeVolume = (i: number) => setVolumes(volumes.filter((_, idx) => idx !== i))
  const updateVolume = (i: number, field: 'host' | 'container', value: string) => {
    const next = [...volumes]
    next[i][field] = value
    setVolumes(next)
  }

  const addNetwork = () => setNetworks([...networks, ''])
  const removeNetwork = (i: number) => setNetworks(networks.filter((_, idx) => idx !== i))
  const updateNetwork = (i: number, value: string) => {
    const next = [...networks]
    next[i] = value
    setNetworks(next)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    const portMap: Record<string, string> = {}
    ports.forEach((p) => {
      if (p.host && p.container) portMap[p.host] = p.container
    })

    const env = envVars.filter((e) => e.includes('='))

    const volMap: Record<string, string> = {}
    volumes.forEach((v) => {
      if (v.host && v.container) volMap[v.host] = v.container
    })

    const netList = networks.filter((n) => n.trim() !== '')

    const payload: any = {
      image,
      tag,
      name: name || undefined,
      ports: portMap,
      env,
      volumes: volMap,
      networks: netList,
      privileged,
      user: user || undefined,
      restartPolicy: restartPolicy || undefined,
    }

    if (capAdd) payload.capAdd = capAdd.split(',').map((s) => s.trim()).filter(Boolean)
    if (capDrop) payload.capDrop = capDrop.split(',').map((s) => s.trim()).filter(Boolean)
    if (securityOpt) payload.securityOpt = securityOpt.split(',').map((s) => s.trim()).filter(Boolean)

    try {
      const res = await api.post('/containers/run', payload)
      if (res.data.success) {
        setSuccess(res.data.message)
        queryClient.invalidateQueries({ queryKey: ['containers'] })
        setTimeout(() => {
          window.location.href = '/containers'
        }, 1500)
      } else {
        setError(res.data.message)
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to deploy container')
    } finally {
      setLoading(false)
    }
  }

  const portRangeText = meData?.role === 'superadmin'
    ? 'Superadmin — no port restrictions'
    : meData?.portStart > 0 && meData?.portEnd > 0
      ? `Your allowed port range: ${meData.portStart} - ${meData.portEnd}`
      : 'No port range assigned'

  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">Deploy Container</h1>
      <p className="text-sm text-slate-500 mb-4">{portRangeText}</p>

      <div className="max-w-3xl bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{error}</div>
        )}
        {success && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg">{success}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Basic */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Image *</label>
              <input type="text" value={image} onChange={(e) => setImage(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                placeholder="e.g. nginx, redis, postgres" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tag</label>
              <input type="text" value={tag} onChange={(e) => setTag(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                placeholder="latest" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Container Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              placeholder="my-nginx" />
          </div>

          {/* Ports */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-slate-700">Port Mappings</label>
              <button type="button" onClick={addPort} className="text-xs text-blue-600 hover:text-blue-700 font-medium">+ Add Port</button>
            </div>
            <div className="space-y-2">
              {ports.map((p, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input type="text" value={p.host} onChange={(e) => updatePort(i, 'host', e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="Host port" />
                  <span className="text-slate-400 text-sm">→</span>
                  <input type="text" value={p.container} onChange={(e) => updatePort(i, 'container', e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="Container port" />
                  {ports.length > 1 && <button type="button" onClick={() => removePort(i)} className="text-red-500 hover:text-red-600 text-sm px-2">✕</button>}
                </div>
              ))}
            </div>
          </div>

          {/* Env */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-slate-700">Environment Variables</label>
              <button type="button" onClick={addEnv} className="text-xs text-blue-600 hover:text-blue-700 font-medium">+ Add Env</button>
            </div>
            <div className="space-y-2">
              {envVars.map((env, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input type="text" value={env} onChange={(e) => updateEnv(i, e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="KEY=value" />
                  {envVars.length > 1 && <button type="button" onClick={() => removeEnv(i)} className="text-red-500 hover:text-red-600 text-sm px-2">✕</button>}
                </div>
              ))}
            </div>
          </div>

          {/* Volumes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-slate-700">Volume Mounts</label>
              <button type="button" onClick={addVolume} className="text-xs text-blue-600 hover:text-blue-700 font-medium">+ Add Volume</button>
            </div>
            <div className="space-y-2">
              {volumes.map((v, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input type="text" value={v.host} onChange={(e) => updateVolume(i, 'host', e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="Host path (e.g. /data)" />
                  <span className="text-slate-400 text-sm">→</span>
                  <input type="text" value={v.container} onChange={(e) => updateVolume(i, 'container', e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="Container path" />
                  {volumes.length > 1 && <button type="button" onClick={() => removeVolume(i)} className="text-red-500 hover:text-red-600 text-sm px-2">✕</button>}
                </div>
              ))}
            </div>
          </div>

          {/* Networks */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-slate-700">Networks</label>
              <button type="button" onClick={addNetwork} className="text-xs text-blue-600 hover:text-blue-700 font-medium">+ Add Network</button>
            </div>
            <div className="space-y-2">
              {networks.map((n, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input type="text" value={n} onChange={(e) => updateNetwork(i, e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="Network name (e.g. bridge, my-net)" />
                  {networks.length > 1 && <button type="button" onClick={() => removeNetwork(i)} className="text-red-500 hover:text-red-600 text-sm px-2">✕</button>}
                </div>
              ))}
            </div>
          </div>

          {/* Advanced */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button type="button" onClick={() => setShowAdvanced(!showAdvanced)}
              className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition text-sm font-medium text-slate-700">
              <span>⚙️ Advanced Options (Permissions)</span>
              <span>{showAdvanced ? '▲' : '▼'}</span>
            </button>
            {showAdvanced && (
              <div className="p-4 space-y-4">
                <div className="flex items-center gap-3">
                  <input id="priv" type="checkbox" checked={privileged} onChange={(e) => setPrivileged(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500" />
                  <label htmlFor="priv" className="text-sm text-slate-700">Privileged (full host access)</label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">CapAdd (comma separated)</label>
                    <input type="text" value={capAdd} onChange={(e) => setCapAdd(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      placeholder="NET_ADMIN,SYS_PTRACE" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">CapDrop (comma separated)</label>
                    <input type="text" value={capDrop} onChange={(e) => setCapDrop(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      placeholder="ALL" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">SecurityOpt (comma separated)</label>
                  <input type="text" value={securityOpt} onChange={(e) => setSecurityOpt(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    placeholder="seccomp=unconfined,apparmor=unconfined" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">User (UID:GID)</label>
                    <input type="text" value={user} onChange={(e) => setUser(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      placeholder="1000:1000" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Restart Policy</label>
                    <select value={restartPolicy} onChange={(e) => setRestartPolicy(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500">
                      <option value="">No restart</option>
                      <option value="always">Always</option>
                      <option value="unless-stopped">Unless Stopped</option>
                      <option value="on-failure">On Failure</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-2">
            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition disabled:opacity-50 inline-flex items-center justify-center gap-2">
              {loading && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              Deploy Container
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
