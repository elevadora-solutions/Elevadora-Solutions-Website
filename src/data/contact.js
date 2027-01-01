// Replace null values with your real contact details and form key/endpoint.
// You can also supply VITE_WEB3FORMS_KEY or VITE_FORMSPREE_ENDPOINT in a .env file.
export const CONTACT_CONFIG = {
  // Set either 'web3forms' (with accessKey) OR 'formspree' (with formspreeEndpoint).
  provider: 'web3forms',
  web3formsKey: import.meta.env.VITE_WEB3FORMS_KEY || null,
  formspreeEndpoint: import.meta.env.VITE_FORMSPREE_ENDPOINT || null,

}
