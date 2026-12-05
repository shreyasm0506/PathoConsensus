-- Run this whole file in Supabase -> SQL Editor -> New query -> Run

create extension if not exists "pgcrypto";

-- Everyone who signs up gets a profile (linked to Supabase auth user)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('pathologist', 'hospital', 'patient')),
  country text,
  organization text,              -- hospital / lab name
  created_at timestamptz default now()
);

-- A biopsy case, posted by a hospital
create table if not exists cases (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  description text,
  tissue_type text,
  patient_age int,
  patient_sex text check (patient_sex in ('male', 'female', 'other')),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz default now()
);

-- Images belonging to a case (files live in Supabase Storage)
create table if not exists case_images (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references cases(id) on delete cascade,
  storage_path text not null,
  file_name text,
  created_at timestamptz default now()
);

-- One diagnosis per pathologist per case
create table if not exists diagnoses (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references cases(id) on delete cascade,
  pathologist_id uuid not null references profiles(id) on delete cascade,
  diagnosis text not null,
  confidence int not null check (confidence between 1 and 5),
  notes text,
  created_at timestamptz default now(),
  unique (case_id, pathologist_id)
);

create index if not exists idx_cases_hospital on cases(hospital_id);
create index if not exists idx_images_case on case_images(case_id);
create index if not exists idx_diag_case on diagnoses(case_id);

-- The backend uses the service-role key, which bypasses RLS.
-- Enabling RLS with no policies blocks anyone hitting the tables directly with the public key.
alter table profiles enable row level security;
alter table cases enable row level security;
alter table case_images enable row level security;
alter table diagnoses enable row level security;

-- Storage bucket for biopsy images (private)
insert into storage.buckets (id, name, public)
values ('biopsy-images', 'biopsy-images', false)
on conflict (id) do nothing;
