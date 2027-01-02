import atelierVoyage from '../assets/projects/atelier-voyage.jpeg'
import travelAgencyModerate from '../assets/projects/travel-agency-moderate.png'

// Add your real projects here: name, type, screenshot (imported image or URL), and live url.
export const PROJECTS = [
  {
    id: 'atelier-voyage',
    name: 'Atelier Voyage',
    type: 'Travel Website',
    screenshot: atelierVoyage,
    url: 'https://travel-agency-website-demo-wine.vercel.app/',
  },
  {
    id: 'travel-agency-moderate',
    name: 'Travel Agency Moderate Website',
    type: 'Travel Agency Website',
    screenshot: travelAgencyModerate,
    imageFit: 'contain',
    url: 'https://travel-agency-website-2-frontend.vercel.app/index.html',
  },
  {
    id: 'project-03',
    name: 'Project 03',
    type: 'Type pending',
    screenshot: null,
    url: null,
  },
]
