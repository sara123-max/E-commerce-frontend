import { createBrowserRouter, type RouteObject } from 'react-router'
import { PlatformLayout } from '@/layouts/PlatformLayout'
import { HomePage } from '@/features/platform/pages/HomePage'
import { NotFoundPage } from '@/features/platform/pages/NotFoundPage'

/**
 * Application routes. Areas added in later phases:
 * - /auth/*       registration, login, password recovery (Phase 2, AuthLayout)
 * - /dashboard/*  merchant back-office (DashboardLayout)
 * - /admin/*      platform Super Admin (AdminLayout)
 * - storefront    resolved from the shop subdomain (StorefrontLayout)
 */
export const routes: RouteObject[] = [
  {
    element: <PlatformLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export function createAppRouter() {
  return createBrowserRouter(routes)
}
