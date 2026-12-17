# Horizon Smart School - Project Guide

## Project Overview
Horizon Smart School is a modern school management platform designed for education and smart administration. The project is a full-stack application featuring a highly interactive frontend and a robust backend.

### Key Technologies
- **Frontend**: [TanStack Start](https://tanstack.com/router/v1/docs/guide/start/overview) (React + SSR), TanStack Router, TanStack Query.
- **Styling**: Tailwind CSS v4, Radix UI components, Lucide icons.
- **Backend**: Express.js (Node.js) with JWT authentication and middleware.
- **Database**: MySQL/PostgreSQL (via Drizzle ORM and Supabase).
- **Tooling**: Vite, Bun/npm, Vitest for testing, ESLint/Prettier for linting.

---

## Getting Started

### Prerequisites
- Node.js (v18+) or Bun.
- Access to a Supabase/MySQL instance (refer to `.env` configuration).

### Installation
```bash
# Install dependencies
npm install
# or if using bun
bun install
```

### Running the Project
```bash
# Start the development server (Frontend + SSR)
npm run dev

# Start the backend server
cd backend && npm run dev
```

### Testing
```bash
# Run tests using Vitest
npm test
```

---

## Project Structure

- `src/`: Primary frontend application source.
  - `routes/`: File-based routing (TanStack Router). `__root.tsx` defines the main layout and QueryClient provider.
  - `components/`: Reusable UI components (Radix UI + Tailwind).
  - `hooks/`: Custom React hooks.
  - `integrations/`: Third-party service integrations (e.g., Supabase, Lovable).
  - `lib/`: Utility functions and shared logic.
- `backend/`: Express-based API server.
  - `controllers/`: Business logic for API endpoints.
  - `routes/`: API route definitions.
  - `middleware/`: Authentication and security layers.
- `database/` & `supabase/`: Database schemas, migrations, and Supabase configurations.
- `public/`: Static assets.

---

## Development Workflow

### Routing
This project uses **TanStack Router**'s file-based routing. To add a new page:
1. Create a `.tsx` file in `src/routes/`.
2. The route tree is automatically generated in `src/routeTree.gen.ts`.

### Styling
We use **Tailwind CSS v4**. Styles are defined using utility classes. Shared components are built on top of **Radix UI** primitives for accessibility.

### Database Changes
Database management is handled via **Drizzle ORM**.
- Configuration: `drizzle.config.ts`.
- Backend uses `mysql2` or `postgres` depending on the environment.

---

## Key Concepts

- **SSR (Server-Side Rendering)**: Managed by TanStack Start. Data fetching is handled via `loader` functions and TanStack Query.
- **Authentication**: JWT-based auth implemented in the backend and integrated into the frontend via `@lovable.dev/cloud-auth-js`.
- **Error Reporting**: Integrated Lovable error reporting in the root error boundary.

---

## Common Tasks

### Adding a New UI Component
1. Create the component in `src/components/ui/`.
2. Use Radix UI primitives if high accessibility is required.
3. Export from an `index.ts` if appropriate.

### Creating a New API Endpoint
1. Define the route in `backend/routes/`.
2. Implement the controller in `backend/controllers/`.
3. Add necessary validation using `zod`.

---

## Troubleshooting

- **SSR Hydration Issues**: Ensure that browser-only APIs (like `window` or `localStorage`) are wrapped in `useEffect` or check for `typeof window !== 'undefined'`.
- **Route Generation**: If routes aren't updating, ensure `vite dev` is running, as it triggers the TanStack Router generator.
- **Backend Connection**: Check `.env` files in both the root and `backend/` directories to ensure database credentials are correct.

---

## References
- [TanStack Start Documentation](https://tanstack.com/router/v1/docs/guide/start/overview)
- [Tailwind CSS v4 Docs](https://tailwindcss.com/docs)
- [Vite Documentation](https://vitejs.dev/)
- [Supabase Documentation](https://supabase.com/docs)
