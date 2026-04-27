import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../utils/api'
import { getUser } from '../utils/auth'

interface Image {
  id: string
  repoTags: string[]
  repoDigests: string[]
  size: number
  created: number
  labels?: Record<string, string>
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

export function ImageTable({ images }: { images: Image[] }) {
  const queryClient = useQueryClient()
  const [removingId, setRemovingId] = React.useState<string | null>(null)
  const currentUser = getUser()
  const isSuperadmin = currentUser?.role === 'superadmin'

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/images/${id}`)
    },
    onMutate: (id) => setRemovingId(id),
    onSettled: () => setRemovingId(null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['images'] })
    },
  })

  const formatDate = (ts: number) => {
    try {
      return new Date(ts * 1000).toLocaleString()
    } catch {
      return String(ts)
    }
  }

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Images</h2>
      <div className="overflow-x-auto bg-white rounded-lg shadow">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-700">
            <tr>
              <th className="text-left px-4 py-3">ID</th>
              <th className="text-left px-4 py-3">Repository:Tag</th>
              <th className="text-left px-4 py-3">Size</th>
              <th className="text-left px-4 py-3">Created</th>
              {isSuperadmin && <th className="text-left px-4 py-3">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {images.map((img) => (
              <tr key={img.id} className="border-t hover:bg-gray-50">
                <td className="px-4 py-3 font-mono">{img.id.slice(7, 19)}</td>
                <td className="px-4 py-3">
                  {img.repoTags?.length ? img.repoTags.join(', ') : '<none>:<none>'}
                </td>
                <td className="px-4 py-3">{formatBytes(img.size)}</td>
                <td className="px-4 py-3">{formatDate(img.created)}</td>
                {isSuperadmin && (
                  <td className="px-4 py-3">
                    <button
                      onClick={() => removeMutation.mutate(img.id)}
                      disabled={removingId === img.id}
                      className="text-xs px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition disabled:opacity-50 inline-flex items-center gap-1"
                    >
                      {removingId === img.id && (
                        <span className="w-3 h-3 border border-red-600 border-t-transparent rounded-full animate-spin" />
                      )}
                      Remove
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {images.length === 0 && (
              <tr>
                <td colSpan={isSuperadmin ? 5 : 4} className="px-4 py-6 text-center text-gray-500">
                  No images found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
