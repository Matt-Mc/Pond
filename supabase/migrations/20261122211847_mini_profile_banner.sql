alter table public.profiles add column banner_colour text not null default 'pond'
  check (banner_colour in ('pond', 'sky', 'lilac', 'peach', 'rose', 'slate'));
