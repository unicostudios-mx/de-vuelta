# Cómo dar de alta un aliado

Los aliados (veterinarias, refugios, rescatistas) se dan de alta **a mano**
en Supabase. No hay panel de admin ni auto-registro: darlo de alta es la
verificación (acta constitutiva o RFC del rescatista, revisados por fuera).

## 1. Crear el aliado

Supabase → SQL Editor:

```sql
insert into public.partners (name, type, address, lat, lng, phone, website, description, hours)
values (
  'Nombre del aliado',
  'shelter',                    -- 'vet' | 'shelter' | 'rescue'
  'Calle y número, Colonia, Benito Juárez',
  19.3700, -99.1600,            -- clic derecho en Google Maps → copiar coordenadas
  '55 1234 5678',
  'https://ejemplo.mx',         -- con https://, o null
  'Qué hace, en una o dos frases.',
  'L-V 10:00-18:00'
);
```

Con eso ya aparece en `/aliados`. Las coordenadas deben caer dentro de
Benito Juárez.

**Rescatistas (`type = 'rescue'`)**: su dirección nunca se publica y su
punto en el mapa se muestra aproximado (~300 m), porque suelen operar
desde su casa. Igual hay que capturar dirección y coordenadas reales.

## 2. Darle acceso al panel (para publicar animales y recibir solicitudes)

1. La persona del refugio se registra en la app como cualquier usuario.
2. Vincular su cuenta:

```sql
update public.partners
set user_id = (select id from auth.users where email = 'correo@del-refugio.mx')
where name = 'Nombre del aliado';
```

Al volver a entrar verá **Panel de aliado** en el menú. Una cuenta solo
puede estar vinculada a un aliado. Para que le lleguen los avisos (nuevas
solicitudes, casos de rescate) debe aceptar las notificaciones en su
teléfono.

Una veterinaria sin cuenta vinculada solo aparece en el directorio.

## 3. Dar de baja

```sql
update public.partners set active = false where name = 'Nombre del aliado';
```

Desaparece del directorio, sus animales salen de la vitrina y su cuenta
pierde el panel. No se borra nada.

## Medir el piloto

```sql
select count(*) from public.adoption_requests where status = 'adopted';  -- adopciones facilitadas
select type, count(*) from public.partners where active group by type;   -- aliados activos
```
