-- Support several owner emails (comma-separated) and add Amany as co-owner
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text; owners text;
begin
  select value into owners from public.settings where key = 'ownerEmail';
  select role into r from public.team where email = lower(new.email);
  if r is null and owners is not null and lower(new.email) = any (select btrim(lower(x)) from unnest(string_to_array(owners, ',')) as x) then r := 'admin'; end if;
  insert into public.profiles (id, email, name, role)
  values (new.id, lower(new.email), coalesce(nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)), coalesce(r,'student'))
  on conflict (id) do nothing;
  return new;
end; $$;
revoke execute on function public.handle_new_user() from anon, authenticated, public;

update public.settings set value = 'rafeekelmeanawy@gmail.com,amanyaaelgendy2020@gmail.com' where key = 'ownerEmail';
update public.profiles set role = 'admin' where email = 'amanyaaelgendy2020@gmail.com';
