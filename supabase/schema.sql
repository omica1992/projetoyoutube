-- Schema Supabase para o Estúdio 3D
-- Execute este script no SQL Editor do seu projeto Supabase.

create table if not exists public.projects (
  slug text primary key,
  titulo text not null default '',
  pedido text not null default '',
  roteiro jsonb,
  storyboard jsonb,
  tempos jsonb,
  estado jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_updated_at_idx on public.projects (updated_at desc);

-- Trigger para atualizar updated_at automaticamente
create or replace function public.set_projects_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_projects_updated_at();

-- Storage bucket privado para áudios (voz.wav), vídeos (.mp4) e pranchas (checagem.jpg).
-- O browser envia direto com URL assinada e lê com URL assinada; nada fica público.
insert into storage.buckets (id, name, public)
values ('studio-media', 'studio-media', false)
on conflict (id) do update set public = false;

drop policy if exists "Public read studio-media" on storage.objects;
