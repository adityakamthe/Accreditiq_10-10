/**
 * Global API base URL configuration.
 * Uses VITE_API_URL environment variable when deployed (e.g., on Vercel),
 * falling back to local Express server at http://localhost:3001.
 */
export const API_BASE: string = (import.meta.env.VITE_API_URL as string) || 'http://localhost:3001';
