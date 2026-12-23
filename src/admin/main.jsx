import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import '../styles/typography.css'
import '../styles/search-content.css'
import '../pages/TeachersPage.css'
import AdminApp from './AdminApp.jsx'
import './admin.css'

createRoot(document.getElementById('admin-root')).render(<StrictMode><AdminApp /></StrictMode>)
