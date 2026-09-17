import axios from 'axios'

const getApiUrl = (): string => {
  return `http://${import.meta.env.VITE_API_URL}`
}

const httpClient = axios.create({
  baseURL: getApiUrl(),
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: 30000,
})

httpClient.interceptors.request.use(
  (request) => {
    return request
  },
  (error) => {
    return Promise.reject(error)
  },
)

httpClient.interceptors.response.use(
  (response) => {
    return response
  },
  (error) => {
    // Handle global errors
    console.error('Received error', error)
    return Promise.reject(error)
  },
)

export default httpClient
