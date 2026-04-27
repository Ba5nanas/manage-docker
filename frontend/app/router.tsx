import { createRouter } from '@tanstack/react-router'
import { rootRoute } from './routes/__root'
import { indexRoute } from './routes/index'
import { containersRoute } from './routes/containers'
import { imagesRoute } from './routes/images'
import { loginRoute } from './routes/login'
import { installRoute } from './routes/install'
import { monitorRoute } from './routes/monitor'
import { volumesRoute } from './routes/volumes'
import { networksRoute } from './routes/networks'
import { usersRoute } from './routes/users'

const routeTree = rootRoute.addChildren([
  indexRoute,
  containersRoute,
  imagesRoute,
  volumesRoute,
  networksRoute,
  loginRoute,
  installRoute,
  monitorRoute,
  usersRoute,
])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
