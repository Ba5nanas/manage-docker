import { createRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../utils/api'
import { ContainerTable } from '../components/ContainerTable'
import { rootRoute } from './__root'

export const containersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/containers',
  component: ContainersComponent,
})

function ContainersComponent() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['containers'],
    queryFn: () => api.get('/containers').then((r) => r.data.data),
  })

  if (isLoading) return <p>Loading containers...</p>
  if (error) return <p className="text-red-600">Error loading containers</p>

  return <ContainerTable containers={data || []} />
}
