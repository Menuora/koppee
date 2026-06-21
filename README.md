# Koppee Hotel / Restaurant Website Template

This template is ready for Vercel deployment with an owner dashboard at `/admin`.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy the environment file:
   ```bash
   copy .env.example .env
   ```

3. Fill these values in `.env`:
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD`
   - `SESSION_SECRET`
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`

4. Run locally:
   ```bash
   npm run dev
   ```

5. Open:
   - Website: `http://localhost:3000`
   - Admin: `http://localhost:3000/admin`

## Deploy To Vercel

Import this folder/repository in Vercel, add the same environment variables, and deploy. GitHub Pages can still host the static pages, but bookings, admin login, settings, and Cloudinary uploads require the Vercel API routes.

## Checks

Run:
```bash
npm run check
npm run smoke
```
