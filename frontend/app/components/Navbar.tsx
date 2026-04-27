import * as React from 'react'
import { Link } from '@tanstack/react-router'

interface NavbarProps {
  loggedIn?: boolean
  user?: any
  onLogout?: () => void
}

export function Navbar({ loggedIn, user, onLogout }: NavbarProps) {
  const isSuperadmin = user?.role === 'superadmin'

  return (
    <nav className="bg-gray-900 text-white">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link to="/" className="font-bold text-lg hover:text-gray-300">
            🐳 Docker Manager
          </Link>
          {loggedIn && (
            <div className="flex gap-4 text-sm">
              <Link to="/containers" className="hover:text-gray-300" activeProps={{ className: 'text-blue-400' }}>
                Containers
              </Link>
              <Link to="/images" className="hover:text-gray-300" activeProps={{ className: 'text-blue-400' }}>
                Images
              </Link>
              <Link to="/volumes" className="hover:text-gray-300" activeProps={{ className: 'text-blue-400' }}>
                Volumes
              </Link>
              <Link to="/networks" className="hover:text-gray-300" activeProps={{ className: 'text-blue-400' }}>
                Networks
              </Link>
              <Link to="/install" className="hover:text-gray-300" activeProps={{ className: 'text-blue-400' }}>
                Deploy
              </Link>
              <Link to="/monitor" className="hover:text-gray-300" activeProps={{ className: 'text-blue-400' }}>
                Monitor
              </Link>
              {isSuperadmin && (
                <Link to="/users" className="hover:text-gray-300" activeProps={{ className: 'text-purple-400' }}>
                  Users
                </Link>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-4">
          {loggedIn ? (
            <>
              <span className="text-sm text-gray-400">
                {user?.username || 'User'}
                {isSuperadmin && (
                  <span className="ml-1.5 px-1.5 py-0.5 bg-purple-600 text-white text-[10px] rounded">admin</span>
                )}
              </span>
              <button
                onClick={onLogout}
                className="text-sm px-3 py-1.5 bg-gray-800 hover:bg-gray-700 rounded-lg transition"
              >
                Logout
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="text-sm px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded-lg transition"
            >
              Login
            </Link>
          )}
        </div>
      </div>
    </nav>
  )
}
