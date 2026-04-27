import { createRootRoute, Outlet } from '@tanstack/react-router'
import * as React from 'react'
import { Navbar } from '../components/Navbar'
import { getUser, isLoggedIn, removeToken, setUser } from '../utils/auth'
import { api } from '../utils/api'
import '../styles.css'

export const rootRoute = createRootRoute({
  component: RootComponent,
  beforeLoad: () => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/login' && !isLoggedIn()) {
      window.location.href = '/login'
      throw new Error('Unauthorized')
    }
  },
})

function RootComponent() {
  const [loggedIn, setLoggedIn] = React.useState(isLoggedIn())
  const [user, setUserState] = React.useState(getUser)

  React.useEffect(() => {
    const check = () => setLoggedIn(isLoggedIn())
    window.addEventListener('storage', check)
    const interval = setInterval(check, 500)
    return () => {
      window.removeEventListener('storage', check)
      clearInterval(interval)
    }
  }, [])

  // Sync user role from server on mount
  React.useEffect(() => {
    if (!isLoggedIn()) return
    api.get('/auth/me')
      .then((res) => {
        if (res.data?.data) {
          const serverUser = res.data.data
          // Merge with local user to keep ID
          const localUser = getUser() || {}
          const merged = { ...localUser, ...serverUser }
          setUser(merged)
          setUserState(merged)
        }
      })
      .catch(() => {
        // silently fail
      })
  }, [loggedIn])

  const handleLogout = () => {
    removeToken()
    setLoggedIn(false)
    setUserState(null)
    window.location.href = '/login'
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Navbar loggedIn={loggedIn} user={user} onLogout={handleLogout} />
      <main className="max-w-6xl mx-auto p-6">
        <Outlet />
      </main>
    </div>
  )
}
