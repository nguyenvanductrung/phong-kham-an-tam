insert into patients(id,patient_code,full_name,phone,created_at,updated_at,notes)
select md5('antam-demo26-'||p)::uuid,'BN-DEMO26-'||p,'Bệnh nhân mẫu '||p,
       '00028'||lpad(p::text,5,'0'),min(t),min(t),'Demo 2026'
from (select p,to_timestamp('2026'||stamp,'YYYYMMDDHH24MI')-lead_minutes*interval '1 minute' t from demo) x
where p<>0 group by p on conflict(id) do nothing;
do $$ begin
 if not exists(select from patients where id='22222222-2222-4222-8222-222222222222') then
  raise exception 'Missing built-in patient';
 end if;
 if (select count(*) from patients where patient_code like 'BN-DEMO26-%')<>3933 then
  raise exception 'Unexpected patient count';
 end if;
end $$;
