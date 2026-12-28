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

Antes de habilitar los accesos del equipo, aplicá la migración
`supabase/migrations/20261218000000_staff_access.sql` en Supabase. Luego creá
el primer administrador desde la carpeta del backend:

```bash
npm run bootstrap-admin -- admin@concesionario.com "Nombre del administrador"
```

El comando crea o convierte esa cuenta existente en administrador, genera una
clave temporal y la muestra una sola vez. El administrador debe cambiarla al
iniciar sesión. No hay registro público; desde el panel, el administrador puede
crear cuentas de miembros y entregarles su clave temporal.

Para administrar el ciclo de vida de las publicaciones, aplicá también
`supabase/migrations/20261219000000_listing_workflow.sql`.
Para guardar `deleted` en el estado de las publicaciones eliminadas y poder
recuperar su estado anterior, aplicá en orden las migraciones
`20261220000000_listing_soft_delete_status.sql` y
`20261221000000_backfill_listing_deleted_status.sql`.
Para guardar la modalidad de pago, marcar promociones y usar pesos argentinos,
aplicá también `supabase/migrations/20261222000000_listing_payment_promotion_ars.sql`.
Para habilitar/deshabilitar usuarios y archivarlos conservando sus autos, aplicá
`supabase/migrations/20261223000000_user_access_status.sql`.
Para bloquear escrituras directas de clientes al bucket de imágenes, aplicá
`supabase/migrations/20261227000000_restrict_listing_storage_writes.sql`. Esta
migración usa el bucket `listings`; si `SUPABASE_STORAGE_BUCKET` tiene otro
valor, adaptá el identificador de bucket antes de aplicarla.

Los intentos de autenticación tienen límites por cuenta y por IP. Las rutas que
reciben datos validan los campos permitidos y rechazan propiedades adicionales.
Archivar un usuario bloquea su acceso y conserva sus datos y publicaciones;
recuperarlo no lo habilita automáticamente.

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
| POST | /api/auth/register | No | Deshabilitado; las cuentas las crea el administrador |
| POST | /api/auth/login | No | Iniciar sesión |
| GET | /api/auth/me | Sí | Usuario actual |
| PUT | /api/auth/password | Sí | Cambiar clave temporal |
| GET | /api/users | Administrador | Listar usuarios del equipo |
| POST | /api/users | Administrador | Crear un usuario del equipo |
| GET | /api/users/:id/listings | Administrador | Ver las publicaciones de un usuario |
| PATCH | /api/users/:id/status | Administrador | Habilitar o deshabilitar un usuario (`is_active`) |
| PATCH | /api/users/:id/restore | Administrador | Recuperar un usuario archivado (queda deshabilitado) |
| DELETE | /api/users/:id | Administrador | Archivar un usuario y conservar sus publicaciones |
| GET | /api/listings | No | Listar autos |
| GET | /api/listings/search | No | Buscar autos |
| GET | /api/listings/filters | No | Opciones de filtros disponibles para autos publicados |
| GET | /api/listings/:id | No | Detalle de auto |
| POST | /api/listings | Sí | Publicar auto |
| PATCH | /api/listings/:id | Sí | Editar auto |
| PATCH | /api/listings/:id/status | Sí | Marcar publicado, vendido o agotado |
| PATCH | /api/listings/:id/restore | Sí | Recuperar publicación eliminada |
| DELETE | /api/listings/:id | Sí | Eliminar auto |
| GET | /api/listings/my-listings | Sí | Mis publicaciones |
| GET | /api/brands?category_id=:id | No | Marcas, opcionalmente filtradas por categoría |
| GET | /api/brands/categories | No | Categorías activas |
| GET | /api/brands/:id/models | No | Modelos por marca |
| POST | /api/brands | Sí | Crear marca (`name`, `category_id`) |
| POST | /api/brands/:id/models | Sí | Crear modelo para una marca |
| GET | /api/favorites | Sí | Mis favoritos |
| POST | /api/favorites/:id | Sí | Toggle favorito |
| POST | /api/inquiries | Opcional | Enviar consulta |
| GET | /api/inquiries/my-inquiries | Sí | Consultas recibidas |
| POST | /api/uploads | Sí | Subir imágenes |

## Seguridad de archivos

Las cargas actuales aceptan únicamente JPEG, PNG y WEBP de hasta 5 MB. El
servidor identifica el formato decodificando los bytes, rechaza imágenes
animadas o de más de 20 megapíxeles y vuelve a codificar la imagen antes de
guardarla; el nombre y la extensión enviados por el cliente no se usan. La
salida se limita a 2560 px por lado y el bucket queda restringido a esos tipos.
No se ejecutan archivos PHP ni comandos: las imágenes se procesan en memoria y
se guardan en Supabase Storage. Los videos no están habilitados.

Para incorporar videos en el futuro, agregá una ruta y límites independientes,
guardá los originales en cuarentena privada y transcodificá en un proceso
aislado antes de publicarlos. No amplíes la lista MIME de imágenes para aceptar
videos.

## Variables de entorno

| Variable | Descripción |
|----------|-------------|
| PORT | Puerto del servidor (default: 3001) |
| SUPABASE_URL | URL de tu proyecto Supabase |
| SUPABASE_SERVICE_KEY | Service Role Key (nunca expongas al frontend) |
| SUPABASE_STORAGE_BUCKET | Bucket de imágenes (default: `listings`) |
| JWT_SECRET | Secreto para firmar tokens |
| JWT_EXPIRES_IN | Duración del token (default: 7d) |
| FRONTEND_URL | URL del frontend para CORS |

## Categorías y marcas

Aplicá `supabase/migrations/20261213000000_brand_category.sql` en Supabase antes de
crear marcas asociadas a categorías. La migración agrega `brands.category_id` y
asigna las marcas existentes a la categoría cuyo nombre sea `Auto`, si existe.
Las marcas nuevas requieren un `category_id` válido; al consultar marcas, enviá
ese identificador para obtener únicamente las de la categoría seleccionada.
