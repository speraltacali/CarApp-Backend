# Carento API

Backend Node.js + Express + Supabase para Carento.

## Instalación

```bash
cd backend
npm install
```

## Configuración

```bash
cp .env.example .env
# Edita .env con tus credenciales de Supabase
```

## Ejecutar

```bash
# Desarrollo
npm run dev

# Producción
npm start
```

## Endpoints

| Método | Endpoint | Auth | Descripción |
|--------|----------|------|-------------|
| POST | /api/auth/register | No | Crear cuenta |
| POST | /api/auth/login | No | Iniciar sesión |
| GET | /api/auth/me | Sí | Usuario actual |
| GET | /api/listings | No | Listar autos |
| GET | /api/listings/search | No | Buscar autos |
| GET | /api/listings/:id | No | Detalle de auto |
| POST | /api/listings | Sí | Publicar auto |
| PATCH | /api/listings/:id | Sí | Editar auto |
| DELETE | /api/listings/:id | Sí | Eliminar auto |
| GET | /api/listings/my-listings | Sí | Mis publicaciones |
| GET | /api/brands | No | Marcas |
| GET | /api/brands/:id/models | No | Modelos por marca |
| GET | /api/favorites | Sí | Mis favoritos |
| POST | /api/favorites/:id | Sí | Toggle favorito |
| POST | /api/inquiries | Opcional | Enviar consulta |
| GET | /api/inquiries/my-inquiries | Sí | Consultas recibidas |
| POST | /api/uploads | Sí | Subir imágenes |

## Variables de entorno

| Variable | Descripción |
|----------|-------------|
| PORT | Puerto del servidor (default: 3001) |
| SUPABASE_URL | URL de tu proyecto Supabase |
| SUPABASE_SERVICE_KEY | Service Role Key (nunca expongas al frontend) |
| JWT_SECRET | Secreto para firmar tokens |
| JWT_EXPIRES_IN | Duración del token (default: 7d) |
| FRONTEND_URL | URL del frontend para CORS |
