import { createRoute } from '@tanstack/react-router'
import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../utils/api'
import { rootRoute } from './__root'

export const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomeComponent,
})

/* Inline SVG icons */
const CpuIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/></svg>
)
const MemoryIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 19v-3"/><path d="M10 19v-3"/><path d="M14 19v-3"/><path d="M18 19v-3"/><path d="M8 11V9"/><path d="M16 11V9"/><path d="M12 11V9"/><path d="M2 15h20"/><path d="M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7z"/></svg>
)
const BoxIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>
)
const ImageIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
)
const ActivityIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/></svg>
)
const HeartIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
)
const ServerIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/></svg>
)

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

function MiniRing({ value, color }: { value: number; color: string }) {
  const r = 20
  const c = 2 * Math.PI * r
  const p = Math.min(value, 100)
  const dash = `${(p / 100) * c} ${c}`
  const colorMap: Record<string, string> = {
    blue: 'text-blue-500',
    emerald: 'text-emerald-500',
    amber: 'text-amber-500',
    rose: 'text-rose-500',
    indigo: 'text-indigo-500',
  }
  return (
    <div className="relative w-14 h-14">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 48 48">
        <circle cx="24" cy="24" r={r} stroke="currentColor" strokeWidth="6" fill="none" className="text-slate-100" />
        <circle cx="24" cy="24" r={r} stroke="currentColor" strokeWidth="6" fill="none" strokeDasharray={dash} className={colorMap[color] || colorMap.blue} strokeLinecap="round" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-slate-700">{Math.round(p)}%</span>
    </div>
  )
}

function HomeComponent() {
  const queryClient = useQueryClient()
  const [pruning, setPruning] = React.useState(false)

  const { data: info, isLoading: infoLoading } = useQuery({
    queryKey: ['systemInfo'],
    queryFn: () => api.get('/system/info').then((r) => r.data.data),
  })

  const { data: containers } = useQuery({
    queryKey: ['containers'],
    queryFn: () => api.get('/containers').then((r) => r.data.data),
  })

  const { data: images } = useQuery({
    queryKey: ['images'],
    queryFn: () => api.get('/images').then((r) => r.data.data),
  })

  const { data: stats } = useQuery({
    queryKey: ['systemStats'],
    queryFn: () => api.get('/system/stats').then((r) => r.data.data),
    refetchInterval: 2000,
  })

  const running = containers?.filter((c: any) => c.state === 'running')?.length ?? 0
  const stopped = containers?.filter((c: any) => c.state !== 'running')?.length ?? 0
  const totalContainers = containers?.length ?? 0
  const totalImages = images?.length ?? 0

  const handleSystemPrune = async () => {
    if (!confirm('⚠️ System Prune All\n\nThis will remove ALL stopped containers, unused networks, dangling images, and build cache.\n\nAre you sure?')) return
    setPruning(true)
    try {
      const res = await api.post('/system/prune')
      alert(res.data.message)
      queryClient.invalidateQueries({ queryKey: ['containers'] })
      queryClient.invalidateQueries({ queryKey: ['images'] })
      queryClient.invalidateQueries({ queryKey: ['systemInfo'] })
    } catch (err: any) {
      alert(err.response?.data?.message || err.message)
    } finally {
      setPruning(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">Overview of your Docker environment</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-full text-xs font-semibold ring-1 ring-emerald-200">
          <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          Docker {info?.ServerVersion || '—'}
        </div>
      </div>

      {/* Top Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Containers */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex items-center gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <BoxIcon />
          </div>
          <div className="flex-1">
            <p className="text-sm text-slate-500 font-medium">Containers</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <p className="text-2xl font-bold text-slate-900">{totalContainers}</p>
              <span className="text-xs text-emerald-600 font-medium">{running} running</span>
            </div>
          </div>
          <MiniRing value={(running / Math.max(totalContainers, 1)) * 100} color="blue" />
        </div>

        {/* Images */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex items-center gap-4">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <ImageIcon />
          </div>
          <div className="flex-1">
            <p className="text-sm text-slate-500 font-medium">Images</p>
            <p className="text-2xl font-bold text-slate-900">{totalImages}</p>
          </div>
        </div>

        {/* CPU */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex items-center gap-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <CpuIcon />
          </div>
          <div className="flex-1">
            <p className="text-sm text-slate-500 font-medium">CPU Usage</p>
            <p className="text-2xl font-bold text-slate-900">{stats?.cpu?.usage?.toFixed(1) ?? '—'}%</p>
          </div>
          <MiniRing value={stats?.cpu?.usage ?? 0} color="amber" />
        </div>

        {/* RAM */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex items-center gap-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <MemoryIcon />
          </div>
          <div className="flex-1">
            <p className="text-sm text-slate-500 font-medium">Memory</p>
            <p className="text-2xl font-bold text-slate-900">{stats?.ram?.usagePercent?.toFixed(1) ?? '—'}%</p>
            <p className="text-xs text-slate-400">{formatBytes(stats?.ram?.used ?? 0)} / {formatBytes(stats?.ram?.total ?? 0)}</p>
          </div>
          <MiniRing value={stats?.ram?.usagePercent ?? 0} color="emerald" />
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Container Status */}
        <div className="lg:col-span-2 space-y-6">
          {/* Container Breakdown */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-4">Container Status</h2>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="text-center p-4 bg-emerald-50 rounded-xl">
                <p className="text-3xl font-bold text-emerald-700">{running}</p>
                <p className="text-sm text-emerald-600 font-medium mt-1">Running</p>
              </div>
              <div className="text-center p-4 bg-slate-50 rounded-xl">
                <p className="text-3xl font-bold text-slate-700">{stopped}</p>
                <p className="text-sm text-slate-600 font-medium mt-1">Stopped</p>
              </div>
              <div className="text-center p-4 bg-blue-50 rounded-xl">
                <p className="text-3xl font-bold text-blue-700">{totalContainers}</p>
                <p className="text-sm text-blue-600 font-medium mt-1">Total</p>
              </div>
            </div>
            {/* Mini container list */}
            {containers && containers.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Recent Containers</p>
                {containers.slice(0, 5).map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-2 h-2 rounded-full shrink-0 ${c.state === 'running' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      <span className="text-sm font-medium text-slate-700 truncate">{c.names[0]?.replace('/', '') || c.id.slice(0, 12)}</span>
                    </div>
                    <span className="text-xs text-slate-500 shrink-0 ml-2">{c.image}</span>
                  </div>
                ))}
                {containers.length > 5 && (
                  <p className="text-xs text-slate-400 text-center pt-1">+ {containers.length - 5} more</p>
                )}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-4">Quick Actions</h2>
            <div className="flex flex-wrap gap-3">
              <a href="/containers" className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition">
                <BoxIcon /> Manage Containers
              </a>
              <a href="/images" className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition">
                <ImageIcon /> Manage Images
              </a>
              <a href="/install" className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition">
                <ActivityIcon /> Deploy Container
              </a>
              <button
                onClick={handleSystemPrune}
                disabled={pruning}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-medium rounded-lg transition disabled:opacity-50"
              >
                {pruning && <span className="w-4 h-4 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />}
                ⚠️ System Prune All
              </button>
            </div>
          </div>
        </div>

        {/* Right: System Info */}
        <div className="space-y-6">
          {/* Docker Engine Info */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                <ServerIcon />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Engine Info</h2>
            </div>
            {infoLoading ? (
              <div className="animate-pulse space-y-3">
                <div className="h-4 bg-slate-100 rounded w-3/4" />
                <div className="h-4 bg-slate-100 rounded w-1/2" />
                <div className="h-4 bg-slate-100 rounded w-2/3" />
              </div>
            ) : info ? (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Version</span>
                  <span className="font-medium text-slate-900">{info.ServerVersion}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Architecture</span>
                  <span className="font-medium text-slate-900">{info.Architecture}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">OS</span>
                  <span className="font-medium text-slate-900">{info.OperatingSystem}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Kernel</span>
                  <span className="font-medium text-slate-900">{info.KernelVersion}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">CPUs</span>
                  <span className="font-medium text-slate-900">{info.NCPU}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Memory</span>
                  <span className="font-medium text-slate-900">{formatBytes(info.MemTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Containers</span>
                  <span className="font-medium text-slate-900">{info.Containers} ({info.ContainersRunning} running)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Images</span>
                  <span className="font-medium text-slate-900">{info.Images}</span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400">No info available</p>
            )}
          </div>

          {/* GPU Mini Card */}
          {stats?.gpu?.available && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                  <HeartIcon />
                </div>
                <h2 className="text-lg font-bold text-slate-900">GPU</h2>
              </div>
              {stats.gpu.devices?.map((gpu: any, i: number) => (
                <div key={i} className="space-y-3">
                  <p className="text-sm font-medium text-slate-700 truncate">{gpu.name}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">Usage</span>
                    <span className="text-sm font-bold text-slate-900">{gpu.usagePercent}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${Math.min(gpu.usagePercent, 100)}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">VRAM</span>
                    <span className="font-medium text-slate-700">{formatBytes(gpu.memoryUsed)} / {formatBytes(gpu.memoryTotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Temp</span>
                    <span className={`font-bold ${gpu.temperature > 80 ? 'text-rose-600' : gpu.temperature > 60 ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {gpu.temperature}°C
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
