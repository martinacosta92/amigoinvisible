# Amigo Invisible

Aplicación React + Supabase para organizar sorteos privados de Amigo Invisible.

## Qué incluye

- Cuenta de organizador (correo y contraseña con Supabase Auth).
- Creación de varios sorteos.
- Carga manual de participantes y celulares.
- Sorteo sin autoasignaciones.
- Un enlace secreto por participante, que puede abrirse más de una vez.
- Panel que no muestra las asignaciones.
- Preparación de mensajes individuales mediante WhatsApp Web / WhatsApp.
- Eliminación de sorteos y sus enlaces.

## Importante sobre WhatsApp gratuito

La web no envía mensajes por sí sola. Para mantener el proyecto sin costos de API, prepara un enlace `wa.me` con el texto y el enlace privado. El organizador abre cada chat y confirma el envío. El texto no contiene el nombre de la persona asignada; solo incluye el enlace secreto.

## 1. Crear el proyecto Supabase

1. Creá un proyecto en [Supabase](https://supabase.com/).
2. En Authentication > Providers, dejá habilitado Email.
3. En Authentication > URL Configuration, configurá la URL de tu web como Site URL y agregá también `http://localhost:5173/**` en Redirect URLs para desarrollo.
4. Abrí SQL Editor y ejecutá todo el contenido de `supabase/schema.sql`.
5. En Project Settings > API copiá Project URL y la clave `anon` / publishable. Nunca pongas la `service_role` en el frontend.

## 2. Configurar el frontend

```bash
cp .env.example .env
```

Editá `.env` y completá:

```env
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=TU_CLAVE_ANON_PUBLICA
```

Después ejecutá:

```bash
npm install
npm run dev
```

## 3. Instalar Supabase CLI y publicar las funciones

Instalá Supabase CLI siguiendo la guía oficial: https://supabase.com/docs/guides/cli

Desde la carpeta del proyecto:

```bash
supabase login
supabase link --project-ref TU_PROJECT_REF
supabase functions deploy create-draw
supabase functions deploy reveal-result --no-verify-jwt
```

Las Edge Functions reciben automáticamente `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` en el entorno de Supabase. No copies la clave `service_role` al archivo `.env` ni al código del navegador.

## 4. Publicar la web

Podés publicar el frontend en Vercel:

1. Subí esta carpeta a un repositorio privado o público de GitHub.
2. Importá el repositorio en [Vercel](https://vercel.com/).
3. En Environment Variables agregá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
4. Usá `npm run build` como comando de build y `dist` como directorio de salida.
5. En Supabase > Authentication > URL Configuration, agregá el dominio final de Vercel a Site URL y Redirect URLs.

Para que los enlaces `/r/CODIGO` funcionen al recargar, Vercel debe redirigir rutas al `index.html`. Creá `vercel.json` en la raíz con:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

## Privacidad: cómo está diseñado

- La tabla `assignments` tiene RLS habilitado y no tiene políticas de lectura para `anon` ni `authenticated`.
- Las asignaciones solo son creadas y consultadas por Edge Functions usando la clave `service_role` en el servidor.
- La función `create-draw` exige una sesión válida y asocia el sorteo al organizador.
- El navegador recibe nombres, teléfonos y tokens privados para preparar los mensajes, pero nunca recibe los destinatarios asignados.
- La base guarda hashes SHA-256 de los tokens, no los tokens originales.
- La función pública `reveal-result` devuelve únicamente el nombre asignado para el token presentado.
- Eliminar el sorteo elimina participantes y asignaciones mediante `ON DELETE CASCADE`, invalidando los enlaces.

## Límites y recomendaciones

- Cargá números con código de país, solo dígitos. Ejemplo Uruguay: `59899123456`.
- Se requieren al menos 2 participantes; se recomienda usar 3 o más.
- El enlace privado funciona para quien lo tenga. No lo publiques ni lo reenvíes a otra persona.
- El organizador no puede recuperar los enlaces después de cerrar o actualizar la página, porque los tokens sin procesar no se guardan en la base de datos. Por eso conviene enviar todos los mensajes antes de salir de la pantalla del sorteo.
- La versión inicial no contempla exclusiones (por ejemplo, parejas que no deben tocarse), ni reenvío de enlaces luego de perderlos.
- Los planes gratuitos de proveedores pueden cambiar sus límites y condiciones.

## Nota de seguridad

Este proyecto es una base funcional inicial, no una auditoría de seguridad. Antes de usarlo con datos reales, probá con números propios y revisá las políticas RLS y la configuración de Auth. Nunca compartas la clave `service_role`.
