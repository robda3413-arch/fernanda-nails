-- FERNANDA NAILS | Banco de dados Supabase (PostgreSQL)
-- Execute este arquivo no SQL Editor do seu projeto Supabase.
create extension if not exists btree_gist;

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(10,2),
  duration_minutes integer not null default 60 check (duration_minutes = 60),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.business_days (
  weekday integer primary key check (weekday between 0 and 6),
  is_open boolean not null default false
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_phone text not null,
  service_id uuid not null references public.services(id),
  booking_date date not null,
  start_time time not null,
  end_time time not null,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  created_at timestamptz not null default now(),
  check (end_time = start_time + interval '1 hour'),
  check (start_time >= time '09:00' and end_time <= time '18:00'),
  constraint no_overlapping_bookings exclude using gist (
    tsrange(booking_date + start_time, booking_date + end_time, '[)') with &&
  ) where (status <> 'cancelled')
);

create table if not exists public.blocked_slots (
  id uuid primary key default gen_random_uuid(),
  block_date date not null,
  start_time time not null,
  reason text,
  created_at timestamptz not null default now(),
  check (start_time >= time '09:00' and start_time < time '18:00'),
  unique(block_date,start_time)
);

insert into public.services(name,description,price) values
 ('Manicure','Cuidado e beleza para suas mãos.',null),
 ('Pedicure','Um momento especial para seus pés.',null)
on conflict do nothing;

insert into public.business_days(weekday,is_open)
values (0,false),(1,true),(2,true),(3,true),(4,true),(5,true),(6,true)
on conflict (weekday) do nothing;

alter table public.services enable row level security;
alter table public.business_days enable row level security;
alter table public.bookings enable row level security;
alter table public.blocked_slots enable row level security;

-- Visitantes podem consultar apenas serviços ativos e dias de atendimento.
drop policy if exists "public reads active services" on public.services;
create policy "public reads active services" on public.services for select using (active = true);
drop policy if exists "public reads business days" on public.business_days;
create policy "public reads business days" on public.business_days for select using (true);

-- Somente usuários autenticados (Fernanda) podem consultar/alterar dados administrativos.
drop policy if exists "admin manages services" on public.services;
create policy "admin manages services" on public.services for all to authenticated using (true) with check (true);
drop policy if exists "admin manages days" on public.business_days;
create policy "admin manages days" on public.business_days for all to authenticated using (true) with check (true);
drop policy if exists "admin manages bookings" on public.bookings;
create policy "admin manages bookings" on public.bookings for all to authenticated using (true) with check (true);
drop policy if exists "admin manages blocks" on public.blocked_slots;
create policy "admin manages blocks" on public.blocked_slots for all to authenticated using (true) with check (true);

-- Não há leitura pública da tabela de clientes. A disponibilidade é entregue por RPC.
create or replace function public.get_available_slots(p_date date)
returns table(time text, available boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_open boolean;
  v_dow integer;
  v_hour integer;
  v_time time;
begin
  v_dow := extract(dow from p_date)::integer;
  select is_open into v_open from public.business_days where weekday = v_dow;
  if coalesce(v_open,false) = false or p_date < current_date then
    return;
  end if;
  for v_hour in 9..17 loop
    v_time := make_time(v_hour,0,0);
    return query
    select to_char(v_time,'HH24:MI'),
      not exists(select 1 from public.bookings b
        where b.booking_date=p_date and b.start_time=v_time and b.status <> 'cancelled')
      and not exists(select 1 from public.blocked_slots x
        where x.block_date=p_date and x.start_time=v_time);
  end loop;
end;
$$;
grant execute on function public.get_available_slots(date) to anon, authenticated;

-- Cria o agendamento de forma atômica. A restrição do banco impede reservas duplicadas.
create or replace function public.create_booking(
  p_customer_name text,
  p_customer_phone text,
  p_service_id uuid,
  p_date date,
  p_time time
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_open boolean;
  v_id uuid;
begin
  if length(trim(coalesce(p_customer_name,''))) < 2 or length(trim(coalesce(p_customer_phone,''))) < 8 then
    return jsonb_build_object('success',false,'message','Informe nome e telefone válidos.');
  end if;
  if p_date < current_date or p_time < time '09:00' or p_time >= time '18:00' or date_part('minute',p_time) <> 0 then
    return jsonb_build_object('success',false,'message','Data ou horário inválido.');
  end if;
  select is_open into v_open from public.business_days where weekday=extract(dow from p_date)::integer;
  if coalesce(v_open,false)=false then
    return jsonb_build_object('success',false,'message','A Fernanda não atende neste dia.');
  end if;
  if not exists(select 1 from public.services where id=p_service_id and active=true) then
    return jsonb_build_object('success',false,'message','Serviço indisponível.');
  end if;
  if exists(select 1 from public.blocked_slots where block_date=p_date and start_time=p_time) then
    return jsonb_build_object('success',false,'message','Este horário está bloqueado.');
  end if;
  insert into public.bookings(customer_name,customer_phone,service_id,booking_date,start_time,end_time)
  values(trim(p_customer_name),trim(p_customer_phone),p_service_id,p_date,p_time,p_time+interval '1 hour')
  returning id into v_id;
  return jsonb_build_object('success',true,'booking_id',v_id);
exception when exclusion_violation or unique_violation then
  return jsonb_build_object('success',false,'message','Este horário acabou de ser reservado por outra pessoa.');
end;
$$;
grant execute on function public.create_booking(text,text,uuid,date,time) to anon, authenticated;
