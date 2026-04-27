import { createRoute } from '@tanstack/react-router'
import * as React from 'react'
import { api } from '../utils/api'
import { rootRoute } from './__root'

export const monitorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/monitor',
  component: MonitorComponent,
})

interface Stats {
  cpu: {
    usage: number
    cores: number
    usagePerCore: number[]
  }
  ram: {
    total: number
    used: number
    free: number
    usagePercent: number
  }
  gpu: {
    available: boolean
    count?: number
    devices?: Array<{
      name: string
      usagePercent: number
      memoryTotal: number
      memoryUsed: number
      memoryFree: number
      temperature: number
    }>
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

function ProgressBar({ value, color = 'blue', label }: { value: number; color?: string; label: string }) {
  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-500',
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
    indigo: 'bg-indigo-500',
  }
  const bgClass = colorClasses[color] || colorClasses.blue

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-900">{value.toFixed(1)}%</span>
      </div>
      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full ${bgClass} rounded-full transition-all duration-500`}
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
    </div>
  )
}

function StatCard({ title, children, icon }: { title: string; children: React.ReactNode; icon: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-lg">{icon}</span>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      </div>
      {children}
    </div>
  )
}

function MonitorComponent() {
  const [stats, setStats] = React.useState<Stats | null>(null)
  const [loading, setLoading] = React.useState(true)

  const fetchStats = async () => {
    try {
      const res = await api.get('/system/stats')
      if (res.data.success) {
        setStats(res.data.data)
      }
    } catch (err) {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    fetchStats()
    const interval = setInterval(fetchStats, 2000)
    return () => clearInterval(interval)
  }, [])

  if (loading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!stats) {
    return <p className="text-slate-500">Failed to load stats</p>
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">System Monitor</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* CPU */}
        <StatCard title="CPU" icon="🖥️">
          <div className="space-y-4">
            <ProgressBar value={stats.cpu.usage} color="blue" label="Overall Usage" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
              {stats.cpu.usagePerCore.map((usage, i) => (
                <div key={i} className="bg-slate-50 rounded-lg p-2 text-center">
                  <p className="text-xs text-slate-500">Core {i}</p>
                  <p className="text-sm font-bold text-slate-900">{usage.toFixed(0)}%</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-1">{stats.cpu.cores} cores detected</p>
          </div>
        </StatCard>

        {/* RAM */}
        <StatCard title="Memory" icon="🧠">
          <div className="space-y-4">
            <ProgressBar value={stats.ram.usagePercent} color="emerald" label="Usage" />
            <div className="grid grid-cols-3 gap-3 mt-3">
              <div className="bg-slate-50 rounded-lg p-3 text-center">
                <p className="text-xs text-slate-500">Total</p>
                <p className="text-sm font-bold text-slate-900">{formatBytes(stats.ram.total)}</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3 text-center">
                <p className="text-xs text-slate-500">Used</p>
                <p className="text-sm font-bold text-slate-900">{formatBytes(stats.ram.used)}</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3 text-center">
                <p className="text-xs text-slate-500">Free</p>
                <p className="text-sm font-bold text-slate-900">{formatBytes(stats.ram.free)}</p>
              </div>
            </div>
          </div>
        </StatCard>

        {/* GPU */}
        <StatCard title="GPU" icon="🎮">
          {!stats.gpu.available ? (
            <div className="text-center py-6 text-slate-400">
              <p className="text-sm">No GPU detected</p>
              <p className="text-xs mt-1">Requires NVIDIA GPU with nvidia-smi</p>
            </div>
          ) : (
            <div className="space-y-4">
              {stats.gpu.devices?.map((gpu, i) => (
                <div key={i} className="space-y-3">
                  <p className="text-sm font-semibold text-slate-700">{gpu.name}</p>
                  <ProgressBar value={gpu.usagePercent} color="indigo" label="GPU Usage" />
                  <ProgressBar
                    value={(gpu.memoryUsed / gpu.memoryTotal) * 100}
                    color="amber"
                    label={`VRAM: ${formatBytes(gpu.memoryUsed)} / ${formatBytes(gpu.memoryTotal)}`}
                  />
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-slate-500">Temperature:</span>
                    <span className={`font-bold ${gpu.temperature > 80 ? 'text-rose-600' : gpu.temperature > 60 ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {gpu.temperature.toFixed(0)}°C
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </StatCard>
      </div>
    </div>
  )
}
