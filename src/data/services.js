import webDevMockup from '../assets/services/web-development.jpg'
import mobileAppsMockup from '../assets/services/mobile-apps.jpg'
import uiUxDesignMockup from '../assets/services/ui-ux-design.jpg'
import brandSystemsMockup from '../assets/services/brand-systems.jpg'

export const SERVICES = [
  {
    id: 'web-development',
    index: '01',
    name: 'Web Development',
    description: 'Fast, scalable websites and web apps engineered properly.',
    image: webDevMockup,
    imageAlt: 'Dark glass browser window mockup representing web development',
  },
  {
    id: 'mobile-apps',
    index: '02',
    name: 'Mobile Apps',
    description: 'Polished iOS and Android products built to perform.',
    image: mobileAppsMockup,
    imageAlt: 'Two dark titanium smartphone mockups representing mobile app development',
  },
  {
    id: 'ui-ux-design',
    index: '03',
    name: 'UI/UX Design',
    description: 'Clear, intuitive interfaces designed around real user flows.',
    image: uiUxDesignMockup,
    imageAlt: 'Layered frosted-glass UI artboards representing UI and UX design',
  },
  {
    id: 'brand-systems',
    index: '04',
    name: 'Brand Systems',
    description: 'Distinctive visual identities crafted for digital-first products.',
    image: brandSystemsMockup,
    imageAlt: 'Minimal black brand book, glass tile, and metal card representing brand systems',
  },
]
