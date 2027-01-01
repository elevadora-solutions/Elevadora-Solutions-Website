import React from 'react'
import { createRoot } from 'react-dom/client'
import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import '@fontsource-variable/sora'
import '@fontsource-variable/manrope'
import App from './App.jsx'
import './styles.css'

gsap.registerPlugin(Flip, ScrollTrigger)

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
