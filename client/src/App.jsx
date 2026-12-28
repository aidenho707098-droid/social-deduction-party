import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Host from './pages/Host'
import Join from './pages/Join'
import Lobby from './pages/Lobby'
import Twemojify from './Twemojify'
import SoundToggle from './sound/SoundToggle'

// Loaded only when someone opens it.
const StylePreview = lazy(() => import('./pages/StylePreview'))

export default function App() {
  return (
    <>
      <Twemojify />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/host" element={<Host />} />
        <Route path="/join/:code?" element={<Join />} />
        <Route path="/lobby/:code" element={<Lobby />} />
        <Route
          path="/style-preview"
          element={
            <Suspense fallback={null}>
              <StylePreview />
            </Suspense>
          }
        />
      </Routes>
      <SoundToggle />
    </>
  )
}
