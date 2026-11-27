import axios from 'axios'
import { supabase } from '@/lib/supabase'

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
  async (request) => {
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (import.meta.env.DEV) {
      console.log('[http-client] ->', request.method, request.url, { hasSession: !!session })
    }

    if (session) {
      request.headers.Authorization = `Bearer ${session.access_token}`
    }

    return request
  },
  (error) => {
    return Promise.reject(error)
  },
)

httpClient.interceptors.response.use(
  (response) => {
    if (import.meta.env.DEV) {
      console.log('[http-client] <-', response.config.method, response.config.url, response.status)
    }
    return response
  },
  (error) => {
    // Handle global errors
    console.error('[http-client] <- error', {
      url: error.config?.url,
      status: error.response?.status,
      data: error.response?.data,
      message: error.message,
    })
    return Promise.reject(error)
  },
)

export default httpClient
