import { createRoot } from 'react-dom/client'
import './index.css'
import ConnectivityCalculator from './pages/ConnectivityCalculator'

// The isolated Docker calculator is explicitly light, independent of the main
// console's remembered theme or system dark preference. No authentication API,
// live cluster client, demo API handlers or infrastructure actions are loaded.
document.documentElement.classList.remove('dark', 'theme-dark')
document.documentElement.classList.add('theme-light')
document.documentElement.style.colorScheme = 'light'
createRoot(document.getElementById('root')!).render(<ConnectivityCalculator standalone />)
