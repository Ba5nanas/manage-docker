import { createRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as React from 'react'
import { api } from '../utils/api'
import { rootRoute } from './__root'

export const usersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/users',
  component: UsersComponent,
})

function UsersComponent() {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get('/users').then((r) => r.data.data),
  })

  const [showForm, setShowForm] = React.useState(false)
  const [username, setUsername] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [portStart, setPortStart] = React.useState('')
  const [portEnd, setPortEnd] = React.useState('')
  const [creating, setCreating] = React.useState(false)
  const [formError, setFormError] = React.useState('')
  const [editingId, setEditingId] = React.useState<number | null>(null)

  const users = data || []

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    setCreating(true)
    try {
      await api.post('/users', {
        username,
        password,
        portStart: parseInt(portStart) || 0,
        portEnd: parseInt(portEnd) || 0,
      })
      setUsername('')
      setPassword('')
      setPortStart('')
      setPortEnd('')
      setShowForm(false)
      queryClient.invalidateQueries({ queryKey: ['users'] })
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to create user')
    } finally {
      setCreating(false)
    }
  }

  const deleteUser = async (id: number, name: string) => {
    if (!confirm(`Delete user "${name}"?`)) return
    try {
      await api.delete(`/users/${id}`)
      queryClient.invalidateQueries({ queryKey: ['users'] })
    } catch (err: any) {
      alert(err.response?.data?.message || err.message)
    }
  }

  const toggleRole = async (id: number, currentRole: string) => {
    const newRole = currentRole === 'superadmin' ? 'user' : 'superadmin'
    const action = newRole === 'superadmin' ? 'Promote' : 'Demote'
    if (!confirm(`${action} this user to ${newRole}?`)) return
    try {
      await api.patch(`/users/${id}`, { role: newRole })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    } catch (err: any) {
      alert(err.response?.data?.message || err.message)
    }
  }

  const updatePortRange = async (id: number, newStart: string, newEnd: string) => {
    try {
      await api.patch(`/users/${id}`, {
        portStart: parseInt(newStart) || 0,
        portEnd: parseInt(newEnd) || 0,
      })
      setEditingId(null)
      queryClient.invalidateQueries({ queryKey: ['users'] })
    } catch (err: any) {
      alert(err.response?.data?.message || err.message)
    }
  }

  if (isLoading) return <p>Loading users...</p>
  if (error) return <p className="text-red-600">Error loading users</p>

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
        >
          {showForm ? 'Cancel' : '+ Add User'}
        </button>
      </div>

      {showForm && (
        <div className="mb-6 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Create New User</h3>
          {formError && (
            <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{formError}</div>
          )}
          <form onSubmit={createUser} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                placeholder="username"
                required
                minLength={3}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                placeholder="min 6 chars"
                required
                minLength={6}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Port Range</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={portStart}
                  onChange={(e) => setPortStart(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="8000"
                />
                <span className="text-slate-400 text-sm">-</span>
                <input
                  type="number"
                  value={portEnd}
                  onChange={(e) => setPortEnd(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="8005"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="w-full px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {creating && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              Create User
            </button>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 font-semibold text-xs uppercase tracking-wider">
            <tr>
              <th className="px-6 py-4">ID</th>
              <th className="px-6 py-4">Username</th>
              <th className="px-6 py-4">Role</th>
              <th className="px-6 py-4">Port Range</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u: any) => (
              <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                <td className="px-6 py-4 font-mono text-slate-500">{u.id}</td>
                <td className="px-6 py-4 font-medium text-slate-900">{u.username}</td>
                <td className="px-6 py-4">
                  <button
                    onClick={() => toggleRole(u.id, u.role)}
                    className={`px-2 py-1 rounded-md text-xs font-medium transition ${
                      u.role === 'superadmin'
                        ? 'bg-purple-100 text-purple-700 hover:bg-purple-200'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                    title="Click to toggle role"
                  >
                    {u.role}
                  </button>
                </td>
                <td className="px-6 py-4">
                  {editingId === u.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        defaultValue={u.portStart > 0 ? u.portStart : ''}
                        id={`start-${u.id}`}
                        className="w-20 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-sm"
                        placeholder="Start"
                      />
                      <span className="text-slate-400">-</span>
                      <input
                        type="number"
                        defaultValue={u.portEnd > 0 ? u.portEnd : ''}
                        id={`end-${u.id}`}
                        className="w-20 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-sm"
                        placeholder="End"
                      />
                      <button
                        onClick={() => {
                          const startEl = document.getElementById(`start-${u.id}`) as HTMLInputElement
                          const endEl = document.getElementById(`end-${u.id}`) as HTMLInputElement
                          updatePortRange(u.id, startEl.value, endEl.value)
                        }}
                        className="px-2 py-1 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded text-xs font-medium"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="px-2 py-1 bg-slate-50 text-slate-600 hover:bg-slate-100 rounded text-xs font-medium"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setEditingId(u.id)}
                      className="px-2 py-1 bg-blue-50 text-blue-700 rounded-md text-xs font-medium hover:bg-blue-100 transition"
                    >
                      {u.portStart > 0 && u.portEnd > 0 ? `${u.portStart} - ${u.portEnd}` : 'Set Range'}
                    </button>
                  )}
                </td>
                <td className="px-6 py-4 text-right">
                  <button
                    onClick={() => deleteUser(u.id, u.username)}
                    className="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-medium transition"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-400 text-sm">No users found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
