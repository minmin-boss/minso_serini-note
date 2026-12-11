import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, CatalogProvider, useAuth } from './state'
import Layout from './components/Layout'
import PageView from './pages/PageView'
import PageEdit from './pages/PageEdit'
import { History, Home, Login, Pending, Search } from './pages/misc'
import { Categories, Import, Users } from './pages/admin'
import './styles.css'

function App() {
  const { state } = useAuth()
  if (state.status === 'loading') return <p className="muted center-text">불러오는 중…</p>
  if (state.status === 'signedOut') return <Login />
  if (state.status === 'error') return <Login message={state.message} />
  const me = state.user
  if (me.status !== 'approved' || !me.role) return <Pending user={me} />
  return (
    <CatalogProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="search" element={<Search />} />
            <Route path="new" element={<PageEdit />} />
            <Route path="p/:pageId" element={<PageView />} />
            <Route path="p/:pageId/edit" element={<PageEdit />} />
            <Route path="p/:pageId/history" element={<History />} />
            {me.role === 'admin' && <Route path="admin/users" element={<Users />} />}
            {me.role === 'admin' && <Route path="admin/categories" element={<Categories />} />}
            {me.role === 'admin' && <Route path="admin/import" element={<Import />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </CatalogProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider><App /></AuthProvider>
  </React.StrictMode>,
)
