import { createRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../utils/api'
import { ImageTable } from '../components/ImageTable'
import { rootRoute } from './__root'

export const imagesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/images',
  component: ImagesComponent,
})

function ImagesComponent() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['images'],
    queryFn: () => api.get('/images').then((r) => r.data.data),
  })

  if (isLoading) return <p>Loading images...</p>
  if (error) return <p className="text-red-600">Error loading images</p>

  return <ImageTable images={data || []} />
}
