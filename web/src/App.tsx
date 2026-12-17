import { LandingPage } from './pages/landing/LandingPage'

// The landing page is the only route. The React app-screen prototype was
// dropped (see issue #86): the English app is the existing PWA, localised in PR #94.
export default function App() {
  return <LandingPage />
}
